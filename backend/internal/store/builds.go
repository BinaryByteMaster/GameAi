package store

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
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

type BuildItem struct {
	Position int        `json:"position"`
	ItemID   *uuid.UUID `json:"item_id"`
	Name     string     `json:"name"`
	// Slot is a key of the game's build template (see buildtemplates.go).
	Slot     string   `json:"slot"`
	Quantity *float64 `json:"quantity"`
}

type Build struct {
	ID          uuid.UUID       `json:"id"`
	Title       string          `json:"title"`
	Description *string         `json:"description"`
	Game        BuildGame       `json:"game"`
	Character   *string         `json:"character"`
	Visibility  string          `json:"visibility"`
	Version     int             `json:"version"`
	Patch       *string         `json:"patch"`
	IsStale     bool            `json:"is_stale"`
	Items       []BuildItem     `json:"items"`
	Assumptions json.RawMessage `json:"assumptions"`
	Owner       BuildOwner      `json:"owner"`
	IsOwner     bool            `json:"is_owner"`
	IsSaved     bool            `json:"is_saved"`
	ForkedFrom  *uuid.UUID      `json:"forked_from"`
	PublishedAt *time.Time      `json:"published_at"`
	CreatedAt   time.Time       `json:"created_at"`
	UpdatedAt   time.Time       `json:"updated_at"`
}

type BuildGame struct {
	ID   uuid.UUID `json:"id"`
	Slug string    `json:"slug"`
	Name string    `json:"name"`
}

type BuildOwner struct {
	ID          uuid.UUID `json:"id"`
	DisplayName string    `json:"display_name"`
}

const buildSelect = `SELECT b.id, b.title, b.description, g.id, g.slug, g.name,
  (SELECT cv.name FROM character_versions cv WHERE cv.character_id = b.character_id ORDER BY cv.collected_at DESC LIMIT 1),
  b.visibility, b.current_version, v.patch,
  (v.patch IS NOT NULL AND cur.version IS NOT NULL AND v.patch <> cur.version),
  v.assumptions, p.id, p.display_name, b.forked_from, b.published_at, b.created_at, b.updated_at, v.id
  FROM builds b
  JOIN games g ON g.id = b.game_id
  JOIN profiles p ON p.id = b.owner_id
  JOIN build_versions v ON v.build_id = b.id AND v.version = b.current_version
  LEFT JOIN game_versions cur ON cur.game_id = b.game_id AND cur.is_current`

func (s *Store) scanBuilds(ctx context.Context, rows pgx.Rows, viewer uuid.UUID) ([]Build, error) {
	defer rows.Close()
	var out []Build
	var versionIDs []uuid.UUID
	for rows.Next() {
		var b Build
		var vid uuid.UUID
		if err := rows.Scan(&b.ID, &b.Title, &b.Description, &b.Game.ID, &b.Game.Slug, &b.Game.Name, &b.Character,
			&b.Visibility, &b.Version, &b.Patch, &b.IsStale, &b.Assumptions, &b.Owner.ID, &b.Owner.DisplayName,
			&b.ForkedFrom, &b.PublishedAt, &b.CreatedAt, &b.UpdatedAt, &vid); err != nil {
			return nil, err
		}
		b.IsOwner = viewer != uuid.Nil && viewer == b.Owner.ID
		b.Items = []BuildItem{}
		out = append(out, b)
		versionIDs = append(versionIDs, vid)
	}
	if err := rows.Err(); err != nil || len(out) == 0 {
		return out, err
	}
	idx := map[uuid.UUID]int{}
	for i, v := range versionIDs {
		idx[v] = i
	}
	if viewer != uuid.Nil {
		ids := make([]uuid.UUID, len(out))
		for i := range out {
			ids[i] = out[i].ID
		}
		srows, err := s.DB.Query(ctx, `SELECT build_id FROM saved_builds WHERE user_id = $1 AND build_id = ANY($2)`, viewer, ids)
		if err != nil {
			return nil, err
		}
		saved := map[uuid.UUID]bool{}
		for srows.Next() {
			var id uuid.UUID
			if err := srows.Scan(&id); err != nil {
				srows.Close()
				return nil, err
			}
			saved[id] = true
		}
		srows.Close()
		if err := srows.Err(); err != nil {
			return nil, err
		}
		for i := range out {
			out[i].IsSaved = saved[out[i].ID]
		}
	}
	irows, err := s.DB.Query(ctx, `SELECT build_version_id, position, item_id, item_name, slot, quantity::float8 FROM build_items
	  WHERE build_version_id = ANY($1) ORDER BY build_version_id, position`, versionIDs)
	if err != nil {
		return nil, err
	}
	defer irows.Close()
	for irows.Next() {
		var vid uuid.UUID
		var it BuildItem
		var slot *string
		if err := irows.Scan(&vid, &it.Position, &it.ItemID, &it.Name, &slot, &it.Quantity); err != nil {
			return nil, err
		}
		b := &out[idx[vid]]
		if slot != nil {
			it.Slot = *slot
		} else if t := TemplateFor(b.Game.Slug); t != nil {
			it.Slot = t.DefaultSlot // saved before builds had slots
		}
		b.Items = append(b.Items, it)
	}
	return out, irows.Err()
}

// GetBuild returns a build the viewer may see: their own, or a public one.
func (s *Store) GetBuild(ctx context.Context, id, viewer uuid.UUID) (Build, error) {
	rows, err := s.DB.Query(ctx, buildSelect+` WHERE b.id = $1 AND (b.visibility = 'public' OR b.owner_id = $2)`, id, viewer)
	if err != nil {
		return Build{}, err
	}
	list, err := s.scanBuilds(ctx, rows, viewer)
	if err != nil {
		return Build{}, err
	}
	if len(list) == 0 {
		return Build{}, ErrNotFound
	}
	return list[0], nil
}

func (s *Store) ListPublicBuilds(ctx context.Context, viewer uuid.UUID, game, q string, limit, offset int) ([]Build, int, error) {
	where := ` WHERE b.visibility = 'public' AND ($1 = '' OR g.slug = $1) AND ($2 = '' OR b.title ILIKE $3)`
	var total int
	if err := s.DB.QueryRow(ctx, `SELECT count(*) FROM builds b JOIN games g ON g.id = b.game_id`+where, game, q, like(q)).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.DB.Query(ctx, buildSelect+where+` ORDER BY b.published_at DESC NULLS LAST LIMIT $4 OFFSET $5`, game, q, like(q), limit, offset)
	if err != nil {
		return nil, 0, err
	}
	list, err := s.scanBuilds(ctx, rows, viewer)
	return list, total, err
}

func (s *Store) ListMyBuilds(ctx context.Context, owner uuid.UUID, limit, offset int) ([]Build, int, error) {
	var total int
	if err := s.DB.QueryRow(ctx, `SELECT count(*) FROM builds WHERE owner_id = $1`, owner).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.DB.Query(ctx, buildSelect+` WHERE b.owner_id = $1 ORDER BY b.updated_at DESC LIMIT $2 OFFSET $3`, owner, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	list, err := s.scanBuilds(ctx, rows, owner)
	return list, total, err
}

// SaveBuild bookmarks a build the user may see (public, or their own).
func (s *Store) SaveBuild(ctx context.Context, id, user uuid.UUID) error {
	tag, err := s.DB.Exec(ctx, `INSERT INTO saved_builds (user_id, build_id)
	  SELECT $2, b.id FROM builds b WHERE b.id = $1 AND (b.visibility = 'public' OR b.owner_id = $2)
	  ON CONFLICT DO NOTHING`, id, user)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		var exists bool
		if err := s.DB.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM saved_builds WHERE user_id = $1 AND build_id = $2)`, user, id).Scan(&exists); err != nil {
			return err
		}
		if !exists {
			return ErrNotFound
		}
	}
	return nil
}

// UnsaveBuild removes a bookmark. Removing one that is not there is fine.
func (s *Store) UnsaveBuild(ctx context.Context, id, user uuid.UUID) error {
	_, err := s.DB.Exec(ctx, `DELETE FROM saved_builds WHERE user_id = $1 AND build_id = $2`, user, id)
	return err
}

// ListSavedBuilds lists the user's bookmarks that they can still see, newest save first.
func (s *Store) ListSavedBuilds(ctx context.Context, user uuid.UUID, limit, offset int) ([]Build, int, error) {
	where := ` JOIN saved_builds sb ON sb.build_id = b.id AND sb.user_id = $1 WHERE (b.visibility = 'public' OR b.owner_id = $1)`
	var total int
	if err := s.DB.QueryRow(ctx, `SELECT count(*) FROM builds b`+where, user).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.DB.Query(ctx, buildSelect+where+` ORDER BY sb.created_at DESC LIMIT $2 OFFSET $3`, user, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	list, err := s.scanBuilds(ctx, rows, user)
	return list, total, err
}

type BuildInput struct {
	Game        string          `json:"game"`
	Character   *string         `json:"character"`
	Title       *string         `json:"title"`
	Description *string         `json:"description"`
	Items       *[]ItemEntry    `json:"items"`
	Assumptions json.RawMessage `json:"assumptions"`
}

// ItemEntry is one item sent for a build: a bare name (goes in the game's
// default slot) or {"name", "slot", "quantity"}.
type ItemEntry struct {
	Name     string   `json:"name"`
	Slot     string   `json:"slot"`
	Quantity *float64 `json:"quantity"`
}

func (e *ItemEntry) UnmarshalJSON(b []byte) error {
	var name string
	if err := json.Unmarshal(b, &name); err == nil {
		*e = ItemEntry{Name: name}
		return nil
	}
	type plain ItemEntry
	var p plain
	if err := json.Unmarshal(b, &p); err != nil {
		return fmt.Errorf("an item must be a name or an object with name, slot and quantity")
	}
	*e = ItemEntry(p)
	return nil
}

// resolveItems checks each entry against the game's build template and its
// current item data, and returns the items grouped in the template's slot
// order. Games without a template accept no items (no fake support).
func resolveItems(ctx context.Context, tx pgx.Tx, gameID uuid.UUID, slug string, entries []ItemEntry) ([]BuildItem, error) {
	if len(entries) == 0 {
		return []BuildItem{}, nil
	}
	t := TemplateFor(slug)
	if t == nil {
		return nil, fmt.Errorf("%w: this game does not support builds yet", ErrInvalid)
	}
	if len(entries) > MaxBuildEntries {
		return nil, fmt.Errorf("%w: a build has at most %d items", ErrInvalid, MaxBuildEntries)
	}
	bySlot := map[string][]BuildItem{}
	for _, e := range entries {
		key := strings.TrimSpace(e.Slot)
		if key == "" {
			key = t.DefaultSlot
		}
		sl := t.slot(key)
		if sl == nil {
			return nil, fmt.Errorf("%w: unknown slot %q for this game", ErrInvalid, key)
		}
		if len(bySlot[key]) >= sl.Max {
			if sl.Max == 1 {
				return nil, fmt.Errorf("%w: %s holds one item", ErrInvalid, sl.Label)
			}
			return nil, fmt.Errorf("%w: %s holds at most %d items", ErrInvalid, sl.Label, sl.Max)
		}
		q := e.Quantity
		switch {
		case sl.Quantity == "" && q != nil:
			return nil, fmt.Errorf("%w: %s does not take a quantity", ErrInvalid, sl.Label)
		case q != nil && (*q <= 0 || *q > 1000000):
			return nil, fmt.Errorf("%w: quantity must be more than 0 and at most 1,000,000", ErrInvalid)
		case q != nil && sl.Quantity == QtyCount && *q != float64(int64(*q)):
			return nil, fmt.Errorf("%w: %s needs a whole number", ErrInvalid, sl.Label)
		case q != nil:
			r := float64(int64(*q*100+0.5)) / 100 // the column keeps 2 decimals
			q = &r
		}
		n := strings.TrimSpace(e.Name)
		// A name can appear in more than one category (Minecraft); pick a fitting one.
		rows, err := tx.Query(ctx, `SELECT gi.id, iv.name, coalesce(ic.section, ''), coalesce(ic.name, '') FROM item_versions iv
		  JOIN game_items gi ON gi.id = iv.item_id
		  JOIN game_versions gv ON gv.id = iv.game_version_id AND gv.is_current
		  LEFT JOIN item_categories ic ON ic.id = iv.category_id
		  WHERE gi.game_id = $1 AND lower(iv.name) = lower($2) ORDER BY ic.position NULLS LAST`, gameID, n)
		if err != nil {
			return nil, err
		}
		var found, fit bool
		var id uuid.UUID
		var name string
		for rows.Next() {
			var rid uuid.UUID
			var rname, sec, cat string
			if err := rows.Scan(&rid, &rname, &sec, &cat); err != nil {
				rows.Close()
				return nil, err
			}
			found = true
			if !fit && sl.fits(sec, cat) {
				fit, id, name = true, rid, rname
			}
		}
		rows.Close()
		if err := rows.Err(); err != nil {
			return nil, err
		}
		if !found {
			return nil, fmt.Errorf("%w: unknown item %q for this game's current patch", ErrInvalid, n)
		}
		if !fit {
			return nil, fmt.Errorf("%w: %q does not fit %s", ErrInvalid, n, sl.Label)
		}
		bySlot[key] = append(bySlot[key], BuildItem{ItemID: &id, Name: name, Slot: key, Quantity: q})
	}
	out := make([]BuildItem, 0, len(entries))
	for _, sl := range t.Slots {
		for _, it := range bySlot[sl.Key] {
			it.Position = len(out)
			out = append(out, it)
		}
	}
	return out, nil
}

func writeVersion(ctx context.Context, tx pgx.Tx, buildID, gameID uuid.UUID, version int, items []BuildItem, assumptions json.RawMessage) error {
	if len(assumptions) == 0 || string(assumptions) == "null" {
		assumptions = json.RawMessage(`{}`)
	}
	var vid uuid.UUID
	err := tx.QueryRow(ctx, `INSERT INTO build_versions (build_id, version, game_version_id, patch, assumptions)
	  SELECT $1, $2, gv.id, gv.version, $4 FROM (SELECT 1) x
	  LEFT JOIN game_versions gv ON gv.game_id = $3 AND gv.is_current RETURNING id`,
		buildID, version, gameID, assumptions).Scan(&vid)
	if err != nil {
		return err
	}
	for _, it := range items {
		if _, err := tx.Exec(ctx, `INSERT INTO build_items (build_version_id, position, item_id, item_name, slot, quantity) VALUES ($1, $2, $3, $4, $5, $6)`,
			vid, it.Position, it.ItemID, it.Name, it.Slot, it.Quantity); err != nil {
			return err
		}
	}
	return nil
}

func validTitle(t *string) (string, error) {
	if t == nil {
		return "", fmt.Errorf("%w: title is required", ErrInvalid)
	}
	v := strings.TrimSpace(*t)
	if v == "" || len([]rune(v)) > 80 {
		return "", fmt.Errorf("%w: title must be 1 to 80 characters", ErrInvalid)
	}
	return v, nil
}

func (s *Store) CreateBuild(ctx context.Context, owner uuid.UUID, in BuildInput) (uuid.UUID, error) {
	title, err := validTitle(in.Title)
	if err != nil {
		return uuid.Nil, err
	}
	if in.Description != nil && len([]rune(*in.Description)) > 2000 {
		return uuid.Nil, fmt.Errorf("%w: description is too long", ErrInvalid)
	}
	game, err := s.GetGame(ctx, in.Game)
	if err != nil {
		return uuid.Nil, fmt.Errorf("%w: unknown game", ErrInvalid)
	}
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return uuid.Nil, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	var charID *uuid.UUID
	if in.Character != nil && strings.TrimSpace(*in.Character) != "" {
		var id uuid.UUID
		err := tx.QueryRow(ctx, `SELECT c.id FROM characters c JOIN character_versions cv ON cv.character_id = c.id
		  JOIN game_versions gv ON gv.id = cv.game_version_id AND gv.is_current
		  WHERE c.game_id = $1 AND lower(cv.name) = lower($2)`, game.ID, strings.TrimSpace(*in.Character)).Scan(&id)
		if err != nil {
			return uuid.Nil, fmt.Errorf("%w: unknown character for this game", ErrInvalid)
		}
		charID = &id
	}
	var entries []ItemEntry
	if in.Items != nil {
		entries = *in.Items
	}
	items, err := resolveItems(ctx, tx, game.ID, game.Slug, entries)
	if err != nil {
		return uuid.Nil, err
	}
	var id uuid.UUID
	if err := tx.QueryRow(ctx, `INSERT INTO builds (owner_id, game_id, character_id, title, description) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
		owner, game.ID, charID, title, in.Description).Scan(&id); err != nil {
		return uuid.Nil, err
	}
	if err := writeVersion(ctx, tx, id, game.ID, 1, items, in.Assumptions); err != nil {
		return uuid.Nil, err
	}
	return id, tx.Commit(ctx)
}

// ownedForUpdate locks the build if the user owns it. Someone else's build is
// reported as not found when private, forbidden when public.
func ownedForUpdate(ctx context.Context, tx pgx.Tx, id, owner uuid.UUID) (gameID uuid.UUID, version int, err error) {
	var ownerID uuid.UUID
	var vis string
	err = tx.QueryRow(ctx, `SELECT owner_id, game_id, current_version, visibility FROM builds WHERE id = $1 FOR UPDATE`, id).
		Scan(&ownerID, &gameID, &version, &vis)
	if err != nil {
		return uuid.Nil, 0, notFound(err)
	}
	if ownerID != owner {
		if vis == "public" {
			return uuid.Nil, 0, ErrForbidden
		}
		return uuid.Nil, 0, ErrNotFound
	}
	return gameID, version, nil
}

// UpdateBuild edits metadata in place; a change to items or assumptions saves a new immutable version.
func (s *Store) UpdateBuild(ctx context.Context, id, owner uuid.UUID, in BuildInput) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	gameID, version, err := ownedForUpdate(ctx, tx, id, owner)
	if err != nil {
		return err
	}
	if in.Title != nil {
		t, err := validTitle(in.Title)
		if err != nil {
			return err
		}
		in.Title = &t
	}
	if in.Description != nil && len([]rune(*in.Description)) > 2000 {
		return fmt.Errorf("%w: description is too long", ErrInvalid)
	}
	if in.Items != nil || len(in.Assumptions) > 0 {
		var slug string
		if err := tx.QueryRow(ctx, `SELECT slug FROM games WHERE id = $1`, gameID).Scan(&slug); err != nil {
			return err
		}
		var entries []ItemEntry
		if in.Items != nil {
			entries = *in.Items
		} else {
			rows, err := tx.Query(ctx, `SELECT bi.item_name, coalesce(bi.slot, ''), bi.quantity::float8 FROM build_items bi
			  JOIN build_versions v ON v.id = bi.build_version_id WHERE v.build_id = $1 AND v.version = $2 ORDER BY bi.position`, id, version)
			if err != nil {
				return err
			}
			for rows.Next() {
				var e ItemEntry
				if err := rows.Scan(&e.Name, &e.Slot, &e.Quantity); err != nil {
					rows.Close()
					return err
				}
				entries = append(entries, e)
			}
			rows.Close()
			if err := rows.Err(); err != nil {
				return err
			}
		}
		items, err := resolveItems(ctx, tx, gameID, slug, entries)
		if err != nil {
			return err
		}
		version++
		if err := writeVersion(ctx, tx, id, gameID, version, items, in.Assumptions); err != nil {
			return err
		}
	}
	if _, err := tx.Exec(ctx, `UPDATE builds SET title = COALESCE($2, title), description = COALESCE($3, description),
	  current_version = $4, updated_at = now() WHERE id = $1`, id, in.Title, in.Description, version); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Store) DeleteBuild(ctx context.Context, id, owner uuid.UUID) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if _, _, err := ownedForUpdate(ctx, tx, id, owner); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM builds WHERE id = $1`, id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Store) SetVisibility(ctx context.Context, id, owner uuid.UUID, public bool) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if _, _, err := ownedForUpdate(ctx, tx, id, owner); err != nil {
		return err
	}
	vis := "private"
	if public {
		vis = "public"
	}
	if _, err := tx.Exec(ctx, `UPDATE builds SET visibility = $2,
	  published_at = CASE WHEN $2 = 'public' THEN COALESCE(published_at, now()) ELSE NULL END, updated_at = now() WHERE id = $1`, id, vis); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// DuplicateBuild copies a build the user can see into a new private build they own.
func (s *Store) DuplicateBuild(ctx context.Context, id, owner uuid.UUID) (uuid.UUID, error) {
	src, err := s.GetBuild(ctx, id, owner)
	if err != nil {
		return uuid.Nil, err
	}
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return uuid.Nil, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	title := src.Title
	if len([]rune(title)) > 73 {
		title = string([]rune(title)[:73])
	}
	var newID uuid.UUID
	if err := tx.QueryRow(ctx, `INSERT INTO builds (owner_id, game_id, character_id, title, description, forked_from)
	  SELECT $2, game_id, character_id, $3, description, id FROM builds WHERE id = $1 RETURNING id`,
		id, owner, title+" (copy)").Scan(&newID); err != nil {
		return uuid.Nil, err
	}
	if _, err := tx.Exec(ctx, `WITH v AS (INSERT INTO build_versions (build_id, version, game_version_id, patch, assumptions)
	    SELECT $2, 1, game_version_id, patch, assumptions FROM build_versions WHERE build_id = $1 AND version = $3 RETURNING id)
	  INSERT INTO build_items (build_version_id, position, item_id, item_name, slot, quantity)
	  SELECT v.id, bi.position, bi.item_id, bi.item_name, bi.slot, bi.quantity FROM v, build_items bi
	  JOIN build_versions sv ON sv.id = bi.build_version_id WHERE sv.build_id = $1 AND sv.version = $3`,
		id, newID, src.Version); err != nil {
		return uuid.Nil, err
	}
	return newID, tx.Commit(ctx)
}
