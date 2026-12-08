package store

import (
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

type Game struct {
	ID             uuid.UUID       `json:"id"`
	Slug           string          `json:"slug"`
	Name           string          `json:"name"`
	Genre          *string         `json:"genre"`
	Studio         *string         `json:"studio"`
	Description    *string         `json:"description"`
	SupportLevel   string          `json:"support_level"`
	Capabilities   json.RawMessage `json:"capabilities"`
	CurrentVersion *string         `json:"current_version"`
	VersionStatus  *string         `json:"version_status"`
}

const gameCols = `g.id, g.slug, g.name, g.genre, g.studio, g.description, g.support_level, g.capabilities,
  cv.version, cv.verification_status::text`
const gameFrom = ` FROM games g LEFT JOIN game_versions cv ON cv.game_id = g.id AND cv.is_current`

func scanGame(row interface{ Scan(...any) error }, g *Game) error {
	return row.Scan(&g.ID, &g.Slug, &g.Name, &g.Genre, &g.Studio, &g.Description, &g.SupportLevel, &g.Capabilities,
		&g.CurrentVersion, &g.VersionStatus)
}

func (s *Store) ListGames(ctx context.Context, q, support string, limit, offset int) ([]Game, int, error) {
	where := ` WHERE ($1 = '' OR g.name ILIKE $2 OR g.genre ILIKE $2) AND ($3 = '' OR g.support_level = $3)`
	var total int
	if err := s.DB.QueryRow(ctx, `SELECT count(*)`+gameFrom+where, q, like(q), support).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.DB.Query(ctx, `SELECT `+gameCols+gameFrom+where+`
	  ORDER BY CASE g.support_level WHEN 'full' THEN 0 WHEN 'partial' THEN 1 ELSE 2 END, g.name LIMIT $4 OFFSET $5`,
		q, like(q), support, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	var out []Game
	for rows.Next() {
		var g Game
		if err := scanGame(rows, &g); err != nil {
			return nil, 0, err
		}
		out = append(out, g)
	}
	return out, total, rows.Err()
}

// GetGame accepts a UUID or a slug.
func (s *Store) GetGame(ctx context.Context, idOrSlug string) (Game, error) {
	var g Game
	where := ` WHERE g.slug = $1`
	args := []any{idOrSlug}
	if id, err := uuid.Parse(idOrSlug); err == nil {
		where = ` WHERE g.id = $1`
		args = []any{id}
	}
	err := scanGame(s.DB.QueryRow(ctx, `SELECT `+gameCols+gameFrom+where, args...), &g)
	return g, notFound(err)
}

type Provenance struct {
	Provider           string    `json:"provider"`
	Patch              string    `json:"patch"`
	SourceURL          *string   `json:"source_url"`
	CollectedAt        time.Time `json:"collected_at"`
	VerificationStatus string    `json:"verification_status"`
}

type Item struct {
	ID         uuid.UUID       `json:"id"`
	ExternalID string          `json:"external_id"`
	Name       string          `json:"name"`
	Cost       *int32          `json:"cost"`
	Tags       []string        `json:"tags"`
	Stats      json.RawMessage `json:"stats"`
	Effects    json.RawMessage `json:"effects"`
	BuildsFrom []string        `json:"builds_from"`
	Provenance
}

// ListItems returns items of the game's current version.
func (s *Store) ListItems(ctx context.Context, gameID uuid.UUID, q, tag string, limit, offset int) ([]Item, int, error) {
	from := ` FROM item_versions iv
	  JOIN game_items gi ON gi.id = iv.item_id
	  JOIN game_versions gv ON gv.id = iv.game_version_id AND gv.is_current
	  WHERE gi.game_id = $1 AND ($2 = '' OR iv.name ILIKE $3) AND ($4 = '' OR $4 = ANY(iv.tags))`
	var total int
	if err := s.DB.QueryRow(ctx, `SELECT count(*)`+from, gameID, q, like(q), tag).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.DB.Query(ctx, `SELECT gi.id, gi.external_id, iv.name, iv.cost, iv.tags, iv.stats, iv.effects, iv.builds_from,
	  iv.provider, iv.patch, iv.source_url, iv.collected_at, iv.verification_status::text`+from+`
	  ORDER BY iv.name LIMIT $5 OFFSET $6`, gameID, q, like(q), tag, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	var out []Item
	for rows.Next() {
		var it Item
		if err := rows.Scan(&it.ID, &it.ExternalID, &it.Name, &it.Cost, &it.Tags, &it.Stats, &it.Effects, &it.BuildsFrom,
			&it.Provider, &it.Patch, &it.SourceURL, &it.CollectedAt, &it.VerificationStatus); err != nil {
			return nil, 0, err
		}
		out = append(out, it)
	}
	return out, total, rows.Err()
}

type Character struct {
	ID         uuid.UUID       `json:"id"`
	ExternalID string          `json:"external_id"`
	Name       string          `json:"name"`
	Title      *string         `json:"title"`
	Roles      []string        `json:"roles"`
	Stats      json.RawMessage `json:"stats"`
	Provenance
}

func (s *Store) ListCharacters(ctx context.Context, gameID uuid.UUID, q string, limit, offset int) ([]Character, int, error) {
	from := ` FROM character_versions cv
	  JOIN characters c ON c.id = cv.character_id
	  JOIN game_versions gv ON gv.id = cv.game_version_id AND gv.is_current
	  WHERE c.game_id = $1 AND ($2 = '' OR cv.name ILIKE $3)`
	var total int
	if err := s.DB.QueryRow(ctx, `SELECT count(*)`+from, gameID, q, like(q)).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.DB.Query(ctx, `SELECT c.id, c.external_id, cv.name, cv.title, cv.roles, cv.stats,
	  cv.provider, cv.patch, cv.source_url, cv.collected_at, cv.verification_status::text`+from+`
	  ORDER BY cv.name LIMIT $4 OFFSET $5`, gameID, q, like(q), limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	var out []Character
	for rows.Next() {
		var ch Character
		if err := rows.Scan(&ch.ID, &ch.ExternalID, &ch.Name, &ch.Title, &ch.Roles, &ch.Stats,
			&ch.Provider, &ch.Patch, &ch.SourceURL, &ch.CollectedAt, &ch.VerificationStatus); err != nil {
			return nil, 0, err
		}
		out = append(out, ch)
	}
	return out, total, rows.Err()
}

type Patch struct {
	Version            string     `json:"version"`
	IsCurrent          bool       `json:"is_current"`
	ReleasedAt         *time.Time `json:"released_at"`
	Provider           string     `json:"provider"`
	CollectedAt        time.Time  `json:"collected_at"`
	VerificationStatus string     `json:"verification_status"`
	Changes            int        `json:"changes"`
}

func (s *Store) ListPatches(ctx context.Context, gameID uuid.UUID) ([]Patch, error) {
	rows, err := s.DB.Query(ctx, `SELECT gv.version, gv.is_current, gv.released_at, gv.provider, gv.collected_at,
	  gv.verification_status::text, (SELECT count(*) FROM patch_changes pc WHERE pc.to_version_id = gv.id)
	  FROM game_versions gv WHERE gv.game_id = $1 ORDER BY gv.collected_at DESC LIMIT 50`, gameID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Patch
	for rows.Next() {
		var p Patch
		if err := rows.Scan(&p.Version, &p.IsCurrent, &p.ReleasedAt, &p.Provider, &p.CollectedAt, &p.VerificationStatus, &p.Changes); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

type Guide struct {
	ID                 uuid.UUID `json:"id"`
	GameSlug           string    `json:"game"`
	Title              string    `json:"title"`
	Summary            *string   `json:"summary"`
	Patch              *string   `json:"patch"`
	SourceURL          *string   `json:"source_url"`
	Provider           string    `json:"provider"`
	CollectedAt        time.Time `json:"collected_at"`
	VerificationStatus string    `json:"verification_status"`
}

func (s *Store) ListGuides(ctx context.Context, game, patch, q string, limit, offset int) ([]Guide, int, error) {
	from := ` FROM guides gd JOIN games g ON g.id = gd.game_id
	  WHERE ($1 = '' OR g.slug = $1) AND ($2 = '' OR gd.patch = $2) AND ($3 = '' OR gd.title ILIKE $4 OR gd.summary ILIKE $4)`
	var total int
	if err := s.DB.QueryRow(ctx, `SELECT count(*)`+from, game, patch, q, like(q)).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.DB.Query(ctx, `SELECT gd.id, g.slug, gd.title, gd.summary, gd.patch, gd.source_url, gd.provider, gd.collected_at,
	  gd.verification_status::text`+from+` ORDER BY gd.collected_at DESC, gd.title LIMIT $5 OFFSET $6`,
		game, patch, q, like(q), limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	var out []Guide
	for rows.Next() {
		var g Guide
		if err := rows.Scan(&g.ID, &g.GameSlug, &g.Title, &g.Summary, &g.Patch, &g.SourceURL, &g.Provider, &g.CollectedAt, &g.VerificationStatus); err != nil {
			return nil, 0, err
		}
		out = append(out, g)
	}
	return out, total, rows.Err()
}

// HasVersion reports whether the game has this patch/version on record.
func (s *Store) HasVersion(ctx context.Context, gameID uuid.UUID, version string) (bool, error) {
	var ok bool
	err := s.DB.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM game_versions WHERE game_id = $1 AND version = $2)`, gameID, version).Scan(&ok)
	return ok, err
}
