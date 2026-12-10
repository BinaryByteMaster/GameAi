// Package config reads settings from the environment. Secrets are never logged.
package config

import (
	"errors"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	Env         string // development | test | production
	Port        string
	DatabaseURL string
	CORSOrigins []string
	AutoMigrate bool
	SeedSamples bool
	BodyLimit   int64

	// Supabase Auth. Tokens are verified with the project's JWKS (asymmetric keys)
	// or, for projects still on the legacy shared secret, with SUPABASE_JWT_SECRET.
	SupabaseURL       string
	SupabaseJWTSecret string
	JWTIssuer         string
	JWTAudience       string
	// Optional server-only key (Supabase secret / service_role key) used to delete a user's
	// sign-in record when they delete their account. Never sent to the browser.
	SupabaseSecretKey string

	// Dev-only sign-in that mints a short-lived token with SUPABASE_JWT_SECRET,
	// so the app can be tried without a Supabase project. Refused in production.
	DevLogin bool

	// MediaDir holds build photos when Supabase Storage is not configured
	// (development only; production without Supabase keys has photos turned off).
	MediaDir string

	// AI provider: "mock" (default, clearly labeled) until a hosted provider is approved.
	AIProvider string
}

func Load() (Config, error) {
	c := Config{
		Env:               get("APP_ENV", "development"),
		Port:              get("PORT", "8080"),
		DatabaseURL:       os.Getenv("DATABASE_URL"),
		CORSOrigins:       split(get("CORS_ORIGINS", "http://localhost:3000")),
		AutoMigrate:       getBool("AUTO_MIGRATE", true),
		SeedSamples:       getBool("SEED_SAMPLE_DATA", true),
		BodyLimit:         int64(getInt("BODY_LIMIT_BYTES", 1<<20)),
		SupabaseURL:       strings.TrimRight(os.Getenv("SUPABASE_URL"), "/"),
		SupabaseJWTSecret: os.Getenv("SUPABASE_JWT_SECRET"),
		JWTAudience:       get("SUPABASE_JWT_AUDIENCE", "authenticated"),
		DevLogin:          getBool("DEV_LOGIN", false),
		AIProvider:        get("AI_PROVIDER", "mock"),
		SupabaseSecretKey: os.Getenv("SUPABASE_SECRET_KEY"),
		MediaDir:          get("MEDIA_DIR", ".media"),
	}
	c.JWTIssuer = get("SUPABASE_JWT_ISSUER", "")
	if c.JWTIssuer == "" && c.SupabaseURL != "" {
		c.JWTIssuer = c.SupabaseURL + "/auth/v1"
	}
	if c.JWTIssuer == "" {
		c.JWTIssuer = "gameakashic-dev"
	}
	if c.DatabaseURL == "" {
		return c, errors.New("DATABASE_URL is required")
	}
	if c.SupabaseURL == "" && c.SupabaseJWTSecret == "" {
		return c, errors.New("set SUPABASE_URL (JWKS) or SUPABASE_JWT_SECRET so tokens can be verified")
	}
	if c.Env == "production" && c.DevLogin {
		return c, errors.New("DEV_LOGIN must be off in production")
	}
	if c.DevLogin && len(c.SupabaseJWTSecret) < 32 {
		return c, errors.New("DEV_LOGIN needs SUPABASE_JWT_SECRET of at least 32 characters")
	}
	return c, nil
}

func get(k, def string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return def
}

func getBool(k string, def bool) bool {
	v, err := strconv.ParseBool(os.Getenv(k))
	if err != nil {
		return def
	}
	return v
}

func getInt(k string, def int) int {
	v, err := strconv.Atoi(os.Getenv(k))
	if err != nil || v <= 0 {
		return def
	}
	return v
}

func split(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}
