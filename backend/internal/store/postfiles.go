package store

import (
	"context"
	"fmt"
	"net/url"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Minecraft packs on posts (migration 0015), for other players to download.
const (
	MaxFilesPerPost = 3
	MaxFilesPerUser = 30
	// MaxFileStorage caps all packs together (the free storage plan is 1 GB).
	MaxFileStorage = 100 << 20
)

// PostFile is a pack attached to a post.
type PostFile struct {
	ID    uuid.UUID `json:"id"`
	Name  string    `json:"name"`
	URL   string    `json:"url"`
	Bytes int       `json:"bytes"`
}

// NewPostFilePath names the storage object for a new pack of a post.
func NewPostFilePath(post uuid.UUID) string {
	return fmt.Sprintf("posts/%s/%s.mcpack", post, uuid.New())
}

// addFiles fills in the packs of the posts in list; idx maps a post id to its place.
func (s *Store) addFiles(ctx context.Context, list []Post, ids []uuid.UUID, idx map[uuid.UUID]int) error {
	rows, err := s.DB.Query(ctx, `SELECT post_id, id, name, object_path, bytes FROM post_files
	  WHERE post_id = ANY($1) ORDER BY post_id, position`, ids)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var pid uuid.UUID
		var f PostFile
		var path string
		if err := rows.Scan(&pid, &f.ID, &f.Name, &path, &f.Bytes); err != nil {
			return err
		}
		// Storage answers ?download=<name> with that file name, as a download.
		f.URL = s.photoURL(path) + "?download=" + url.QueryEscape(f.Name)
		list[idx[pid]].Files = append(list[idx[pid]].Files, f)
	}
	return rows.Err()
}

func checkFileRoom(ctx context.Context, tx pgx.Tx, post, user uuid.UUID, size int) (int, error) {
	var n, mine, next int
	var all int64
	if err := tx.QueryRow(ctx, `SELECT count(*) FILTER (WHERE f.post_id = $1), count(*) FILTER (WHERE po.author_id = $2),
	    coalesce(max(f.position) FILTER (WHERE f.post_id = $1) + 1, 0), coalesce(sum(f.bytes), 0)
	  FROM post_files f JOIN posts po ON po.id = f.post_id`, post, user).Scan(&n, &mine, &next, &all); err != nil {
		return 0, err
	}
	switch {
	case n >= MaxFilesPerPost:
		return 0, fmt.Errorf("%w: a post has at most %d packs", ErrInvalid, MaxFilesPerPost)
	case mine >= MaxFilesPerUser:
		return 0, fmt.Errorf("%w: you have reached %d packs; delete one to add another", ErrInvalid, MaxFilesPerUser)
	case all+int64(size) > MaxFileStorage:
		return 0, fmt.Errorf("%w: pack storage on GameAi is full right now", ErrInvalid)
	}
	return min(next, 99), nil
}

// CanAddPostFile checks that the user wrote the post and it has room for a pack of size bytes.
func (s *Store) CanAddPostFile(ctx context.Context, post, user uuid.UUID, size int) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := ownPostForUpdate(ctx, tx, post, user); err != nil {
		return err
	}
	_, err = checkFileRoom(ctx, tx, post, user, size)
	return err
}

func (s *Store) AddPostFile(ctx context.Context, post, user uuid.UUID, path, name string, size int) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := ownPostForUpdate(ctx, tx, post, user); err != nil {
		return err
	}
	next, err := checkFileRoom(ctx, tx, post, user, size)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO post_files (post_id, position, object_path, name, bytes) VALUES ($1, $2, $3, $4, $5)`,
		post, next, path, name, size); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// DeletePostFile removes a pack from the user's post and returns its file path.
func (s *Store) DeletePostFile(ctx context.Context, post, user, file uuid.UUID) (string, error) {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := ownPostForUpdate(ctx, tx, post, user); err != nil {
		return "", err
	}
	var path string
	if err := tx.QueryRow(ctx, `DELETE FROM post_files WHERE id = $1 AND post_id = $2 RETURNING object_path`, file, post).Scan(&path); err != nil {
		return "", notFound(err)
	}
	return path, tx.Commit(ctx)
}
