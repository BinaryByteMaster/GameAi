package store

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

const (
	// MaxPhotosPerBuild caps how many photos one build can show.
	MaxPhotosPerBuild = 6
	// MaxPhotosPerUser caps one account's photos across all its builds (storage is limited).
	MaxPhotosPerUser = 120
)

// checkPhotoRoom fails when the build or the owner has no room for another photo.
func checkPhotoRoom(ctx context.Context, tx pgx.Tx, build, owner uuid.UUID) (next int, err error) {
	var n, total int
	if err := tx.QueryRow(ctx, `SELECT count(*) FILTER (WHERE bp.build_id = $1), count(*)
	  FROM build_photos bp JOIN builds b ON b.id = bp.build_id WHERE b.owner_id = $2 AND bp.kind = 'photo'`, build, owner).Scan(&n, &total); err != nil {
		return 0, err
	}
	if n >= MaxPhotosPerBuild {
		return 0, fmt.Errorf("%w: a build has at most %d photos", ErrInvalid, MaxPhotosPerBuild)
	}
	if total >= MaxPhotosPerUser {
		return 0, fmt.Errorf("%w: you have reached %d photos; delete some to add more", ErrInvalid, MaxPhotosPerUser)
	}
	return nextBuildPosition(ctx, tx, build)
}

// nextBuildPosition is where a new photo or video goes (after all others).
func nextBuildPosition(ctx context.Context, tx pgx.Tx, build uuid.UUID) (int, error) {
	var next int
	err := tx.QueryRow(ctx, `SELECT coalesce(max(position) + 1, 0) FROM build_photos WHERE build_id = $1`, build).Scan(&next)
	return min(next, 99), err
}

// BuildPhoto is a photo or an uploaded video on a build or a post.
type BuildPhoto struct {
	ID     uuid.UUID `json:"id"`
	Kind   string    `json:"kind"` // "photo" or "video"
	URL    string    `json:"url"`
	Width  int       `json:"width"`
	Height int       `json:"height"`
	// DurationMs is a video's length when known.
	DurationMs *int `json:"duration_ms,omitempty"`
}

func (s *Store) photoURL(path string) string {
	if s.MediaURL == nil {
		return ""
	}
	return s.MediaURL(path)
}

// NewPhotoPath names the storage object for a new photo of a build.
func NewPhotoPath(build uuid.UUID) string {
	return fmt.Sprintf("builds/%s/%s.jpg", build, uuid.New())
}

// CanAddPhoto checks that the user owns the build and it has room for one more photo.
func (s *Store) CanAddPhoto(ctx context.Context, build, owner uuid.UUID) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if _, _, err := ownedForUpdate(ctx, tx, build, owner); err != nil {
		return err
	}
	_, err = checkPhotoRoom(ctx, tx, build, owner)
	return err
}

// AddPhoto records a stored photo on the build, after the same checks as CanAddPhoto.
func (s *Store) AddPhoto(ctx context.Context, build, owner uuid.UUID, path string, w, h, size int) (BuildPhoto, error) {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return BuildPhoto{}, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if _, _, err := ownedForUpdate(ctx, tx, build, owner); err != nil {
		return BuildPhoto{}, err
	}
	next, err := checkPhotoRoom(ctx, tx, build, owner)
	if err != nil {
		return BuildPhoto{}, err
	}
	p := BuildPhoto{Kind: "photo", Width: w, Height: h, URL: s.photoURL(path)}
	if err := tx.QueryRow(ctx, `INSERT INTO build_photos (build_id, position, object_path, width, height, bytes)
	  VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`, build, next, path, w, h, size).Scan(&p.ID); err != nil {
		return BuildPhoto{}, err
	}
	if _, err := tx.Exec(ctx, `UPDATE builds SET updated_at = now() WHERE id = $1`, build); err != nil {
		return BuildPhoto{}, err
	}
	return p, tx.Commit(ctx)
}

// DeletePhoto removes a photo from the user's build. It returns the storage
// paths that no build uses any more, for the caller to delete.
func (s *Store) DeletePhoto(ctx context.Context, build, owner, photo uuid.UUID) ([]string, error) {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if _, _, err := ownedForUpdate(ctx, tx, build, owner); err != nil {
		return nil, err
	}
	var path string
	if err := tx.QueryRow(ctx, `DELETE FROM build_photos WHERE id = $1 AND build_id = $2 RETURNING object_path`, photo, build).Scan(&path); err != nil {
		return nil, notFound(err)
	}
	if _, err := tx.Exec(ctx, `UPDATE builds SET updated_at = now() WHERE id = $1`, build); err != nil {
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return s.UnusedPhotoPaths(ctx, []string{path})
}

// PhotoPaths lists the storage paths of a build's photos, or of all of an
// owner's builds when build is uuid.Nil.
func (s *Store) PhotoPaths(ctx context.Context, build, owner uuid.UUID) ([]string, error) {
	var paths []string
	err := s.DB.QueryRow(ctx, `SELECT coalesce(array_agg(DISTINCT bp.object_path), '{}') FROM build_photos bp
	  JOIN builds b ON b.id = bp.build_id WHERE b.owner_id = $2 AND ($1 = '00000000-0000-0000-0000-000000000000'::uuid OR b.id = $1)`,
		build, owner).Scan(&paths)
	return paths, err
}

// UnusedPhotoPaths returns the paths no build_photos row points to any more.
func (s *Store) UnusedPhotoPaths(ctx context.Context, paths []string) ([]string, error) {
	if len(paths) == 0 {
		return nil, nil
	}
	var out []string
	err := s.DB.QueryRow(ctx, `SELECT coalesce(array_agg(p), '{}') FROM unnest($1::text[]) p
	  WHERE NOT EXISTS (SELECT 1 FROM build_photos WHERE object_path = p)`, paths).Scan(&out)
	return out, err
}

// loadPhotos fills the photos of listed builds.
func (s *Store) loadPhotos(ctx context.Context, out []Build) error {
	ids := make([]uuid.UUID, len(out))
	idx := map[uuid.UUID]int{}
	for i := range out {
		ids[i] = out[i].ID
		idx[out[i].ID] = i
		out[i].Photos = []BuildPhoto{}
	}
	rows, err := s.DB.Query(ctx, `SELECT build_id, id, kind, object_path, width, height, duration_ms FROM build_photos
	  WHERE build_id = ANY($1) ORDER BY build_id, position`, ids)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var bid uuid.UUID
		var p BuildPhoto
		var path string
		if err := rows.Scan(&bid, &p.ID, &p.Kind, &path, &p.Width, &p.Height, &p.DurationMs); err != nil {
			return err
		}
		p.URL = s.photoURL(path)
		out[idx[bid]].Photos = append(out[idx[bid]].Photos, p)
	}
	return rows.Err()
}
