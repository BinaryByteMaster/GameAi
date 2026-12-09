package store

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
)

type Profile struct {
	ID          uuid.UUID       `json:"id"`
	DisplayName string          `json:"display_name"`
	AvatarURL   *string         `json:"avatar_url"`
	Bio         *string         `json:"bio"`
	Preferences json.RawMessage `json:"preferences"`
	IsPublic    bool            `json:"is_public"`
	BirthDate   *string         `json:"birth_date"`
	Plan        string          `json:"plan"`
	CreatedAt   time.Time       `json:"created_at"`
}

// EnsureProfile creates the profile row the first time a verified user calls the API.
func (s *Store) EnsureProfile(ctx context.Context, id uuid.UUID, name string) error {
	name = strings.TrimSpace(name)
	if name == "" {
		name = "Gamer"
	}
	if len([]rune(name)) > 40 {
		name = string([]rune(name)[:40])
	}
	_, err := s.DB.Exec(ctx, `INSERT INTO profiles (id, display_name) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING`, id, name)
	return err
}

func (s *Store) GetProfile(ctx context.Context, id uuid.UUID) (Profile, error) {
	var p Profile
	err := s.DB.QueryRow(ctx, `SELECT id, display_name, avatar_url, bio, preferences, is_public, to_char(birth_date, 'YYYY-MM-DD'), plan, created_at FROM profiles WHERE id = $1`, id).
		Scan(&p.ID, &p.DisplayName, &p.AvatarURL, &p.Bio, &p.Preferences, &p.IsPublic, &p.BirthDate, &p.Plan, &p.CreatedAt)
	return p, notFound(err)
}

type ProfilePatch struct {
	DisplayName *string          `json:"display_name"`
	Bio         *string          `json:"bio"`
	IsPublic    *bool            `json:"is_public"`
	Preferences *json.RawMessage `json:"preferences"`
	// BirthDate (YYYY-MM-DD) can be set only while it is empty.
	BirthDate *string `json:"birth_date"`
}

// ErrLocked means the field was already set and cannot change.
var ErrLocked = fmt.Errorf("locked")

func (s *Store) UpdateProfile(ctx context.Context, id uuid.UUID, p ProfilePatch) (Profile, error) {
	if p.BirthDate != nil {
		tag, err := s.DB.Exec(ctx, `UPDATE profiles SET birth_date = $2::date WHERE id = $1 AND (birth_date IS NULL OR birth_date = $2::date)`, id, *p.BirthDate)
		if err != nil {
			return Profile{}, err
		}
		if tag.RowsAffected() == 0 {
			return Profile{}, ErrLocked
		}
	}
	_, err := s.DB.Exec(ctx, `UPDATE profiles SET
	  display_name = COALESCE($2, display_name), bio = COALESCE($3, bio), is_public = COALESCE($4, is_public),
	  preferences = COALESCE($5, preferences), updated_at = now() WHERE id = $1`,
		id, p.DisplayName, p.Bio, p.IsPublic, p.Preferences)
	if err != nil {
		return Profile{}, err
	}
	return s.GetProfile(ctx, id)
}
