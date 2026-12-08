// Package auth verifies Supabase Auth access tokens (signature, issuer,
// audience, expiry) and puts the user's id on the request. The user id always
// comes from the verified token, never from the request body.
package auth

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/MicahParks/keyfunc/v3"
	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"

	"github.com/binarybytemaster/gameai/backend/internal/httpx"
)

const userKey = "auth_user"

// AMREntry is one authentication method Supabase recorded for the session.
type AMREntry struct {
	Method    string `json:"method"`
	Timestamp int64  `json:"timestamp"`
}

type User struct {
	ID    uuid.UUID
	Email string
	Name  string
	// AuthTime is when the user last proved who they are (Supabase "amr" timestamps,
	// else the token's issue time). Used to require a recent sign-in for risky actions.
	AuthTime time.Time
}

type Claims struct {
	Email        string         `json:"email"`
	UserMetadata map[string]any `json:"user_metadata"`
	AMR          []AMREntry     `json:"amr,omitempty"`
	jwt.RegisteredClaims
}

type Verifier struct {
	issuer, audience string
	secret           []byte
	jwks             keyfunc.Keyfunc
}

// NewVerifier uses the project's JWKS when supabaseURL is set, and the legacy
// HS256 secret when secret is set. Either or both may be configured.
func NewVerifier(ctx context.Context, supabaseURL, secret, issuer, audience string) (*Verifier, error) {
	v := &Verifier{issuer: issuer, audience: audience, secret: []byte(secret)}
	if supabaseURL != "" {
		k, err := keyfunc.NewDefaultCtx(ctx, []string{supabaseURL + "/auth/v1/.well-known/jwks.json"})
		if err != nil {
			return nil, fmt.Errorf("jwks: %w", err)
		}
		v.jwks = k
	}
	return v, nil
}

func (v *Verifier) keyFor(t *jwt.Token) (any, error) {
	switch t.Method.Alg() {
	case "HS256":
		if len(v.secret) == 0 {
			return nil, errors.New("HS256 tokens are not accepted")
		}
		return v.secret, nil
	case "RS256", "ES256":
		if v.jwks == nil {
			return nil, errors.New("no JWKS configured")
		}
		return v.jwks.Keyfunc(t)
	}
	return nil, fmt.Errorf("unexpected alg %s", t.Method.Alg())
}

func (v *Verifier) Verify(raw string) (User, error) {
	var c Claims
	_, err := jwt.ParseWithClaims(raw, &c, v.keyFor,
		jwt.WithValidMethods([]string{"HS256", "RS256", "ES256"}),
		jwt.WithIssuer(v.issuer), jwt.WithAudience(v.audience),
		jwt.WithExpirationRequired(), jwt.WithLeeway(30*time.Second))
	if err != nil {
		return User{}, err
	}
	id, err := uuid.Parse(c.Subject)
	if err != nil {
		return User{}, errors.New("subject is not a user id")
	}
	name, _ := c.UserMetadata["full_name"].(string)
	if name == "" {
		name, _ = c.UserMetadata["name"].(string)
	}
	at := time.Time{}
	for _, a := range c.AMR {
		if t := time.Unix(a.Timestamp, 0); t.After(at) {
			at = t
		}
	}
	if at.IsZero() && c.IssuedAt != nil {
		at = c.IssuedAt.Time
	}
	return User{ID: id, Email: c.Email, Name: name, AuthTime: at}, nil
}

// Sign mints a token the verifier accepts (dev sign-in and tests only).
func (v *Verifier) Sign(u User, ttl time.Duration) (string, error) {
	if len(v.secret) == 0 {
		return "", errors.New("no secret")
	}
	now := time.Now()
	c := Claims{Email: u.Email, UserMetadata: map[string]any{"full_name": u.Name}, RegisteredClaims: jwt.RegisteredClaims{
		Subject: u.ID.String(), Issuer: v.issuer, Audience: jwt.ClaimStrings{v.audience},
		IssuedAt: jwt.NewNumericDate(now), ExpiresAt: jwt.NewNumericDate(now.Add(ttl)),
	}}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, c).SignedString(v.secret)
}

// Optional attaches the user when a valid bearer token is present.
// A present but invalid token is rejected rather than silently ignored.
func (v *Verifier) Optional() gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.GetHeader("Authorization")
		if h == "" {
			c.Next()
			return
		}
		raw, ok := strings.CutPrefix(h, "Bearer ")
		if !ok {
			httpx.Fail(c, http.StatusUnauthorized, "unauthorized", "Use a Bearer token")
			return
		}
		u, err := v.Verify(strings.TrimSpace(raw))
		if err != nil {
			httpx.Fail(c, http.StatusUnauthorized, "unauthorized", "Your session is invalid or expired. Please sign in again.")
			return
		}
		c.Set(userKey, u)
		c.Next()
	}
}

// Required rejects requests without a verified user.
func Required() gin.HandlerFunc {
	return func(c *gin.Context) {
		if _, ok := FromContext(c); !ok {
			httpx.Fail(c, http.StatusUnauthorized, "unauthorized", "Sign in required")
			return
		}
		c.Next()
	}
}

func FromContext(c *gin.Context) (User, bool) {
	v, ok := c.Get(userKey)
	if !ok {
		return User{}, false
	}
	u, ok := v.(User)
	return u, ok
}
