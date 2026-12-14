package store

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Uploaded videos share the photo tables (kind = 'video'). Storage on the free
// Supabase plan is 1 GB, so videos are capped per build, per post, per user
// and for the whole site.
const (
	MaxVideosPerBuild = 1
	MaxVideosPerPost  = 1
	// MaxVideosPerUser counts distinct files across one account's builds and posts.
	MaxVideosPerUser = 5
	// MaxVideoStorage caps all uploaded videos together, leaving room for photos.
	MaxVideoStorage = 600 << 20
)

// NewVideoPath names the storage object for a new video ("builds" or "posts").
func NewVideoPath(parent string, id uuid.UUID, ext string) string {
	return fmt.Sprintf("%s/%s/%s.%s", parent, id, uuid.New(), ext)
}

// VideoInput describes a checked video file ready to record.
type VideoInput struct {
	Path          string
	Width, Height int
	Bytes         int64
	// DurationMs is nil when unknown.
	DurationMs *int
}

// checkVideoRoom fails when the user or the site has no room for a video of size bytes.
func checkVideoRoom(ctx context.Context, tx pgx.Tx, user uuid.UUID, size int64) error {
	var mine int
	var all int64
	if err := tx.QueryRow(ctx, `WITH v AS (
	    SELECT bp.object_path, bp.bytes, b.owner_id AS who FROM build_photos bp JOIN builds b ON b.id = bp.build_id WHERE bp.kind = 'video'
	    UNION
	    SELECT pp.object_path, pp.bytes, po.author_id FROM post_photos pp JOIN posts po ON po.id = pp.post_id WHERE pp.kind = 'video')
	  SELECT count(DISTINCT object_path) FILTER (WHERE who = $1),
	    coalesce((SELECT sum(bytes) FROM (SELECT DISTINCT object_path, bytes FROM v) d), 0)
	  FROM v`, user).Scan(&mine, &all); err != nil {
		return err
	}
	if mine >= MaxVideosPerUser {
		return fmt.Errorf("%w: you have reached %d videos; delete one to add another", ErrInvalid, MaxVideosPerUser)
	}
	if all+size > MaxVideoStorage {
		return fmt.Errorf("%w: video storage on GameAi is full right now. Paste a YouTube, Twitch or Vimeo link instead", ErrInvalid)
	}
	return nil
}

func checkBuildVideoRoom(ctx context.Context, tx pgx.Tx, build, owner uuid.UUID, size int64) error {
	var n int
	if err := tx.QueryRow(ctx, `SELECT count(*) FROM build_photos WHERE build_id = $1 AND kind = 'video'`, build).Scan(&n); err != nil {
		return err
	}
	if n >= MaxVideosPerBuild {
		return fmt.Errorf("%w: a build has at most %d uploaded video", ErrInvalid, MaxVideosPerBuild)
	}
	return checkVideoRoom(ctx, tx, owner, size)
}

func checkPostVideoRoom(ctx context.Context, tx pgx.Tx, post, user uuid.UUID, size int64) error {
	var n int
	if err := tx.QueryRow(ctx, `SELECT count(*) FROM post_photos WHERE post_id = $1 AND kind = 'video'`, post).Scan(&n); err != nil {
		return err
	}
	if n >= MaxVideosPerPost {
		return fmt.Errorf("%w: a post has at most %d uploaded video", ErrInvalid, MaxVideosPerPost)
	}
	return checkVideoRoom(ctx, tx, user, size)
}

// CanAddVideo checks that the user owns the build and there is room for a video of size bytes.
func (s *Store) CanAddVideo(ctx context.Context, build, owner uuid.UUID, size int64) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if _, _, err := ownedForUpdate(ctx, tx, build, owner); err != nil {
		return err
	}
	return checkBuildVideoRoom(ctx, tx, build, owner, size)
}

// AddVideo records a stored video on the build, after the same checks as CanAddVideo.
func (s *Store) AddVideo(ctx context.Context, build, owner uuid.UUID, v VideoInput) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if _, _, err := ownedForUpdate(ctx, tx, build, owner); err != nil {
		return err
	}
	if err := checkBuildVideoRoom(ctx, tx, build, owner, v.Bytes); err != nil {
		return err
	}
	next, err := nextBuildPosition(ctx, tx, build)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO build_photos (build_id, position, kind, object_path, width, height, bytes, duration_ms)
	  VALUES ($1, $2, 'video', $3, $4, $5, $6, $7)`, build, next, v.Path, v.Width, v.Height, v.Bytes, v.DurationMs); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE builds SET updated_at = now() WHERE id = $1`, build); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// CanAddPostVideo checks that the user wrote the post and there is room for a video of size bytes.
func (s *Store) CanAddPostVideo(ctx context.Context, post, user uuid.UUID, size int64) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := ownPostForUpdate(ctx, tx, post, user); err != nil {
		return err
	}
	return checkPostVideoRoom(ctx, tx, post, user, size)
}

// AddPostVideo records a stored video on the user's post.
func (s *Store) AddPostVideo(ctx context.Context, post, user uuid.UUID, v VideoInput) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := ownPostForUpdate(ctx, tx, post, user); err != nil {
		return err
	}
	if err := checkPostVideoRoom(ctx, tx, post, user, v.Bytes); err != nil {
		return err
	}
	next, err := nextPostPosition(ctx, tx, post)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO post_photos (post_id, position, kind, object_path, width, height, bytes, duration_ms)
	  VALUES ($1, $2, 'video', $3, $4, $5, $6, $7)`, post, next, v.Path, v.Width, v.Height, v.Bytes, v.DurationMs); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
