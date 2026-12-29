package store

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Community posts on the Game Hub (migration 0012).

const (
	MaxPhotosPerPost = 4
	// MaxPostsPerDay limits how many posts one account can publish in 24 hours (spam guard).
	MaxPostsPerDay = 30
	// MaxPostPhotosPerUser caps one account's post photos (storage is limited).
	MaxPostPhotosPerUser = 120
)

// PostKinds are the kinds of post a player can write.
var PostKinds = []string{"build", "tip", "strategy", "question", "discussion"}

type Post struct {
	ID        uuid.UUID    `json:"id"`
	Kind      string       `json:"kind"`
	Title     string       `json:"title"`
	Body      string       `json:"body"`
	Game      *BuildGame   `json:"game"`
	Build     *PostBuild   `json:"build"`
	Photos    []BuildPhoto `json:"photos"`
	Files     []PostFile   `json:"files"`
	Author    BuildOwner   `json:"author"`
	IsOwner   bool         `json:"is_owner"`
	Likes     int          `json:"likes"`
	Liked     bool         `json:"liked"`
	Comments  int          `json:"comments"`
	CreatedAt time.Time    `json:"created_at"`
	UpdatedAt time.Time    `json:"updated_at"`
	EditedAt  *time.Time   `json:"edited_at"`
}

// PostBuild is the short form of a build attached to a post.
type PostBuild struct {
	ID        uuid.UUID `json:"id"`
	Title     string    `json:"title"`
	Character *string   `json:"character"`
	Game      BuildGame `json:"game"`
	Items     int       `json:"items"`
}

type PostComment struct {
	ID        uuid.UUID  `json:"id"`
	Body      string     `json:"body"`
	Author    BuildOwner `json:"author"`
	IsOwner   bool       `json:"is_owner"`
	CanDelete bool       `json:"can_delete"`
	CreatedAt time.Time  `json:"created_at"`
}

// PostInput is a new post, or the fields to change on one (nil = keep).
type PostInput struct {
	Kind  *string `json:"kind"`
	Title *string `json:"title"`
	Body  *string `json:"body"`
	// Game is a game slug; "" means no particular game.
	Game *string `json:"game"`
	// Build is the id of one of the author's builds; "" removes the attachment.
	Build *string `json:"build"`
}

type PostFilter struct {
	Game, Kind, Q string
	Author        uuid.UUID // only this author's posts when set
}

// The attached build is shown only while the viewer may see it (public, or their own).
const postSelect = `SELECT po.id, po.kind, po.title, po.body, g.id, g.slug, g.name,
  b.id, b.title, (SELECT cv.name FROM character_versions cv WHERE cv.character_id = b.character_id ORDER BY cv.collected_at DESC LIMIT 1),
  bg.id, bg.slug, bg.name,
  (SELECT count(*) FROM build_items bi JOIN build_versions v ON v.id = bi.build_version_id WHERE v.build_id = b.id AND v.version = b.current_version),
  pr.id, pr.display_name,
  (SELECT count(*) FROM post_likes l WHERE l.post_id = po.id),
  EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = po.id AND l.user_id = $1),
  (SELECT count(*) FROM post_comments pc WHERE pc.post_id = po.id),
  po.created_at, po.updated_at, po.edited_at
  FROM posts po
  JOIN profiles pr ON pr.id = po.author_id
  LEFT JOIN games g ON g.id = po.game_id
  LEFT JOIN builds b ON b.id = po.build_id AND (b.visibility = 'public' OR b.owner_id = $1)
  LEFT JOIN games bg ON bg.id = b.game_id`

func (s *Store) scanPosts(ctx context.Context, rows pgx.Rows, viewer uuid.UUID) ([]Post, error) {
	defer rows.Close()
	out := []Post{}
	for rows.Next() {
		var p Post
		var gID, bID, bgID *uuid.UUID
		var gSlug, gName, bTitle, bgSlug, bgName *string
		var bChar *string
		var bItems *int
		if err := rows.Scan(&p.ID, &p.Kind, &p.Title, &p.Body, &gID, &gSlug, &gName,
			&bID, &bTitle, &bChar, &bgID, &bgSlug, &bgName, &bItems,
			&p.Author.ID, &p.Author.DisplayName, &p.Likes, &p.Liked, &p.Comments,
			&p.CreatedAt, &p.UpdatedAt, &p.EditedAt); err != nil {
			return nil, err
		}
		if gID != nil {
			p.Game = &BuildGame{ID: *gID, Slug: *gSlug, Name: *gName}
		}
		if bID != nil {
			p.Build = &PostBuild{ID: *bID, Title: *bTitle, Character: bChar, Game: BuildGame{ID: *bgID, Slug: *bgSlug, Name: *bgName}}
			if bItems != nil {
				p.Build.Items = *bItems
			}
		}
		p.IsOwner = viewer != uuid.Nil && viewer == p.Author.ID
		p.Photos = []BuildPhoto{}
		p.Files = []PostFile{}
		out = append(out, p)
	}
	if err := rows.Err(); err != nil || len(out) == 0 {
		return out, err
	}
	ids := make([]uuid.UUID, len(out))
	idx := map[uuid.UUID]int{}
	for i := range out {
		ids[i] = out[i].ID
		idx[out[i].ID] = i
	}
	prows, err := s.DB.Query(ctx, `SELECT post_id, id, kind, object_path, width, height, duration_ms FROM post_photos
	  WHERE post_id = ANY($1) ORDER BY post_id, position`, ids)
	if err != nil {
		return nil, err
	}
	defer prows.Close()
	for prows.Next() {
		var pid uuid.UUID
		var ph BuildPhoto
		var path string
		if err := prows.Scan(&pid, &ph.ID, &ph.Kind, &path, &ph.Width, &ph.Height, &ph.DurationMs); err != nil {
			return nil, err
		}
		ph.URL = s.photoURL(path)
		out[idx[pid]].Photos = append(out[idx[pid]].Photos, ph)
	}
	if err := prows.Err(); err != nil {
		return nil, err
	}
	return out, s.addFiles(ctx, out, ids, idx)
}

// ListPosts lists published posts, newest first.
func (s *Store) ListPosts(ctx context.Context, viewer uuid.UUID, f PostFilter, limit, offset int) ([]Post, int, error) {
	// The same filter for the count ($1..$5) and the list ($2..$6, after the viewer).
	filter := func(n func(int) string) string {
		return fmt.Sprintf(` WHERE (%[1]s = '' OR g.slug = %[1]s) AND (%[2]s = '' OR po.kind = %[2]s)
	  AND (%[3]s = '' OR po.title ILIKE %[4]s OR po.body ILIKE %[4]s)
	  AND (%[5]s = '00000000-0000-0000-0000-000000000000'::uuid OR po.author_id = %[5]s)`, n(1), n(2), n(3), n(4), n(5))
	}
	args := []any{f.Game, f.Kind, strings.TrimSpace(f.Q), like(f.Q), f.Author}
	var total int
	if err := s.DB.QueryRow(ctx, `SELECT count(*) FROM posts po LEFT JOIN games g ON g.id = po.game_id`+
		filter(func(i int) string { return fmt.Sprintf("$%d", i) }), args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	where := filter(func(i int) string { return fmt.Sprintf("$%d", i+1) })
	args = append([]any{viewer}, args...)
	rows, err := s.DB.Query(ctx, postSelect+where+` ORDER BY po.created_at DESC, po.id LIMIT $7 OFFSET $8`, append(args, limit, offset)...)
	if err != nil {
		return nil, 0, err
	}
	list, err := s.scanPosts(ctx, rows, viewer)
	return list, total, err
}

func (s *Store) GetPost(ctx context.Context, id, viewer uuid.UUID) (Post, error) {
	rows, err := s.DB.Query(ctx, postSelect+` WHERE po.id = $2`, viewer, id)
	if err != nil {
		return Post{}, err
	}
	list, err := s.scanPosts(ctx, rows, viewer)
	if err != nil {
		return Post{}, err
	}
	if len(list) == 0 {
		return Post{}, ErrNotFound
	}
	return list[0], nil
}

func validKind(k string) bool {
	for _, x := range PostKinds {
		if x == k {
			return true
		}
	}
	return false
}

// checkPostFields validates the fields that were sent and normalizes them in place.
func checkPostFields(in *PostInput) error {
	if in.Kind != nil && !validKind(*in.Kind) {
		return fmt.Errorf("%w: kind must be one of %s", ErrInvalid, strings.Join(PostKinds, ", "))
	}
	if in.Title != nil {
		t := strings.TrimSpace(*in.Title)
		if t == "" || len([]rune(t)) > 120 {
			return fmt.Errorf("%w: title must be 1 to 120 characters", ErrInvalid)
		}
		in.Title = &t
	}
	if in.Body != nil {
		b := strings.TrimSpace(*in.Body)
		if len([]rune(b)) > 5000 {
			return fmt.Errorf("%w: the post text can be at most 5000 characters", ErrInvalid)
		}
		in.Body = &b
	}
	return nil
}

// postGame resolves a game slug ("" = none).
func postGame(ctx context.Context, tx pgx.Tx, slug string) (*uuid.UUID, error) {
	slug = strings.TrimSpace(slug)
	if slug == "" {
		return nil, nil
	}
	var id uuid.UUID
	if err := tx.QueryRow(ctx, `SELECT id FROM games WHERE slug = $1`, slug).Scan(&id); err != nil {
		return nil, fmt.Errorf("%w: unknown game", ErrInvalid)
	}
	return &id, nil
}

// attachBuild checks that the build belongs to the author and publishes it, so
// everyone who reads the post can open it. "" means no build.
func attachBuild(ctx context.Context, tx pgx.Tx, raw string, author uuid.UUID) (*uuid.UUID, *uuid.UUID, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil, nil, nil
	}
	id, err := uuid.Parse(raw)
	if err != nil {
		return nil, nil, fmt.Errorf("%w: unknown build", ErrInvalid)
	}
	var owner, game uuid.UUID
	if err := tx.QueryRow(ctx, `SELECT owner_id, game_id FROM builds WHERE id = $1 FOR UPDATE`, id).Scan(&owner, &game); err != nil || owner != author {
		return nil, nil, fmt.Errorf("%w: you can only attach one of your own builds", ErrInvalid)
	}
	if _, err := tx.Exec(ctx, `UPDATE builds SET visibility = 'public', published_at = COALESCE(published_at, now()),
	  updated_at = CASE WHEN visibility = 'public' THEN updated_at ELSE now() END WHERE id = $1`, id); err != nil {
		return nil, nil, err
	}
	return &id, &game, nil
}

func (s *Store) CreatePost(ctx context.Context, author uuid.UUID, in PostInput) (uuid.UUID, error) {
	if in.Kind == nil || in.Title == nil {
		return uuid.Nil, fmt.Errorf("%w: kind and title are required", ErrInvalid)
	}
	if err := checkPostFields(&in); err != nil {
		return uuid.Nil, err
	}
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return uuid.Nil, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	// Serialize one author's posts so the daily limit can't be raced.
	if _, err := tx.Exec(ctx, `SELECT 1 FROM profiles WHERE id = $1 FOR UPDATE`, author); err != nil {
		return uuid.Nil, err
	}
	var recent int
	if err := tx.QueryRow(ctx, `SELECT count(*) FROM posts WHERE author_id = $1 AND created_at > now() - interval '24 hours'`, author).Scan(&recent); err != nil {
		return uuid.Nil, err
	}
	if recent >= MaxPostsPerDay {
		return uuid.Nil, fmt.Errorf("%w: you can publish at most %d posts a day", ErrInvalid, MaxPostsPerDay)
	}
	var gameID *uuid.UUID
	if in.Game != nil {
		if gameID, err = postGame(ctx, tx, *in.Game); err != nil {
			return uuid.Nil, err
		}
	}
	var buildID *uuid.UUID
	if in.Build != nil {
		var bGame *uuid.UUID
		if buildID, bGame, err = attachBuild(ctx, tx, *in.Build, author); err != nil {
			return uuid.Nil, err
		}
		if gameID == nil {
			gameID = bGame // a post with a build is about the build's game
		}
	}
	body := ""
	if in.Body != nil {
		body = *in.Body
	}
	var id uuid.UUID
	if err := tx.QueryRow(ctx, `INSERT INTO posts (author_id, game_id, kind, title, body, build_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		author, gameID, *in.Kind, *in.Title, body, buildID).Scan(&id); err != nil {
		return uuid.Nil, err
	}
	return id, tx.Commit(ctx)
}

// ownPostForUpdate locks the post if the user wrote it. Someone else's post is forbidden.
func ownPostForUpdate(ctx context.Context, tx pgx.Tx, id, user uuid.UUID) error {
	var author uuid.UUID
	if err := tx.QueryRow(ctx, `SELECT author_id FROM posts WHERE id = $1 FOR UPDATE`, id).Scan(&author); err != nil {
		return notFound(err)
	}
	if author != user {
		return ErrForbidden
	}
	return nil
}

func (s *Store) UpdatePost(ctx context.Context, id, user uuid.UUID, in PostInput) error {
	if err := checkPostFields(&in); err != nil {
		return err
	}
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := ownPostForUpdate(ctx, tx, id, user); err != nil {
		return err
	}
	var gameID *uuid.UUID
	if in.Game != nil {
		if gameID, err = postGame(ctx, tx, *in.Game); err != nil {
			return err
		}
	}
	var buildID *uuid.UUID
	if in.Build != nil {
		if buildID, _, err = attachBuild(ctx, tx, *in.Build, user); err != nil {
			return err
		}
	}
	if _, err := tx.Exec(ctx, `UPDATE posts SET kind = COALESCE($2, kind), title = COALESCE($3, title), body = COALESCE($4, body),
	  game_id = CASE WHEN $5 THEN $6 ELSE game_id END, build_id = CASE WHEN $7 THEN $8 ELSE build_id END,
	  updated_at = now(), edited_at = now() WHERE id = $1`,
		id, in.Kind, in.Title, in.Body, in.Game != nil, gameID, in.Build != nil, buildID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// DeletePost removes the user's post and returns its photo, video and pack files for the caller to delete.
func (s *Store) DeletePost(ctx context.Context, id, user uuid.UUID) ([]string, error) {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := ownPostForUpdate(ctx, tx, id, user); err != nil {
		return nil, err
	}
	var paths []string
	if err := tx.QueryRow(ctx, `SELECT coalesce(array_agg(object_path), '{}') FROM (
	    SELECT object_path FROM post_photos WHERE post_id = $1 UNION ALL SELECT object_path FROM post_files WHERE post_id = $1) f`, id).Scan(&paths); err != nil {
		return nil, err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM posts WHERE id = $1`, id); err != nil {
		return nil, err
	}
	return paths, tx.Commit(ctx)
}

// PostPhotoPaths lists the photo, video and pack files of all of a user's posts (for account deletion).
func (s *Store) PostPhotoPaths(ctx context.Context, author uuid.UUID) ([]string, error) {
	var paths []string
	err := s.DB.QueryRow(ctx, `SELECT coalesce(array_agg(pp.object_path), '{}') FROM (
	    SELECT post_id, object_path FROM post_photos UNION ALL SELECT post_id, object_path FROM post_files) pp
	  JOIN posts po ON po.id = pp.post_id WHERE po.author_id = $1`, author).Scan(&paths)
	return paths, err
}

// NewPostPhotoPath names the storage object for a new photo of a post.
func NewPostPhotoPath(post uuid.UUID) string {
	return fmt.Sprintf("posts/%s/%s.jpg", post, uuid.New())
}

func checkPostPhotoRoom(ctx context.Context, tx pgx.Tx, post, user uuid.UUID) (int, error) {
	var n, total int
	if err := tx.QueryRow(ctx, `SELECT count(*) FILTER (WHERE pp.post_id = $1), count(*)
	  FROM post_photos pp JOIN posts po ON po.id = pp.post_id WHERE po.author_id = $2 AND pp.kind = 'photo'`, post, user).Scan(&n, &total); err != nil {
		return 0, err
	}
	if n >= MaxPhotosPerPost {
		return 0, fmt.Errorf("%w: a post has at most %d photos", ErrInvalid, MaxPhotosPerPost)
	}
	if total >= MaxPostPhotosPerUser {
		return 0, fmt.Errorf("%w: you have reached %d post photos; delete some to add more", ErrInvalid, MaxPostPhotosPerUser)
	}
	return nextPostPosition(ctx, tx, post)
}

// nextPostPosition is where a new photo or video goes (after all others).
func nextPostPosition(ctx context.Context, tx pgx.Tx, post uuid.UUID) (int, error) {
	var next int
	err := tx.QueryRow(ctx, `SELECT coalesce(max(position) + 1, 0) FROM post_photos WHERE post_id = $1`, post).Scan(&next)
	return min(next, 99), err
}

// CanAddPostPhoto checks that the user wrote the post and it has room for one more photo.
func (s *Store) CanAddPostPhoto(ctx context.Context, post, user uuid.UUID) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := ownPostForUpdate(ctx, tx, post, user); err != nil {
		return err
	}
	_, err = checkPostPhotoRoom(ctx, tx, post, user)
	return err
}

func (s *Store) AddPostPhoto(ctx context.Context, post, user uuid.UUID, path string, w, h, size int) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := ownPostForUpdate(ctx, tx, post, user); err != nil {
		return err
	}
	next, err := checkPostPhotoRoom(ctx, tx, post, user)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO post_photos (post_id, position, object_path, width, height, bytes) VALUES ($1, $2, $3, $4, $5, $6)`,
		post, next, path, w, h, size); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// DeletePostPhoto removes a photo from the user's post and returns its file path.
func (s *Store) DeletePostPhoto(ctx context.Context, post, user, photo uuid.UUID) (string, error) {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := ownPostForUpdate(ctx, tx, post, user); err != nil {
		return "", err
	}
	var path string
	if err := tx.QueryRow(ctx, `DELETE FROM post_photos WHERE id = $1 AND post_id = $2 RETURNING object_path`, photo, post).Scan(&path); err != nil {
		return "", notFound(err)
	}
	return path, tx.Commit(ctx)
}

// SetPostLike likes or unlikes a post. Repeating either is harmless.
func (s *Store) SetPostLike(ctx context.Context, post, user uuid.UUID, liked bool) error {
	if liked {
		tag, err := s.DB.Exec(ctx, `INSERT INTO post_likes (post_id, user_id) SELECT id, $2 FROM posts WHERE id = $1 ON CONFLICT DO NOTHING`, post, user)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			var ok bool
			if err := s.DB.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM posts WHERE id = $1)`, post).Scan(&ok); err != nil {
				return err
			}
			if !ok {
				return ErrNotFound
			}
		}
		return nil
	}
	_, err := s.DB.Exec(ctx, `DELETE FROM post_likes WHERE post_id = $1 AND user_id = $2`, post, user)
	return err
}

// ListComments returns a post's comments, oldest first. The post's author may delete any of them.
func (s *Store) ListComments(ctx context.Context, post, viewer uuid.UUID) ([]PostComment, error) {
	var author uuid.UUID
	if err := s.DB.QueryRow(ctx, `SELECT author_id FROM posts WHERE id = $1`, post).Scan(&author); err != nil {
		return nil, notFound(err)
	}
	rows, err := s.DB.Query(ctx, `SELECT c.id, c.body, p.id, p.display_name, c.created_at FROM post_comments c
	  JOIN profiles p ON p.id = c.author_id WHERE c.post_id = $1 ORDER BY c.created_at, c.id LIMIT 500`, post)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []PostComment{}
	for rows.Next() {
		var c PostComment
		if err := rows.Scan(&c.ID, &c.Body, &c.Author.ID, &c.Author.DisplayName, &c.CreatedAt); err != nil {
			return nil, err
		}
		c.IsOwner = viewer != uuid.Nil && viewer == c.Author.ID
		c.CanDelete = c.IsOwner || (viewer != uuid.Nil && viewer == author)
		out = append(out, c)
	}
	return out, rows.Err()
}

func (s *Store) AddComment(ctx context.Context, post, user uuid.UUID, body string) (PostComment, error) {
	body = strings.TrimSpace(body)
	if body == "" || len([]rune(body)) > 1000 {
		return PostComment{}, fmt.Errorf("%w: a comment must be 1 to 1000 characters", ErrInvalid)
	}
	c := PostComment{Body: body, IsOwner: true, CanDelete: true}
	err := s.DB.QueryRow(ctx, `WITH ins AS (
	    INSERT INTO post_comments (post_id, author_id, body) SELECT id, $2, $3 FROM posts WHERE id = $1 RETURNING id, author_id, created_at)
	  SELECT ins.id, p.id, p.display_name, ins.created_at FROM ins JOIN profiles p ON p.id = ins.author_id`, post, user, body).
		Scan(&c.ID, &c.Author.ID, &c.Author.DisplayName, &c.CreatedAt)
	return c, notFound(err)
}

// DeleteComment deletes a comment the user wrote, or any comment on the user's own post.
func (s *Store) DeleteComment(ctx context.Context, post, comment, user uuid.UUID) error {
	var author, postAuthor uuid.UUID
	if err := s.DB.QueryRow(ctx, `SELECT c.author_id, po.author_id FROM post_comments c JOIN posts po ON po.id = c.post_id
	  WHERE c.id = $1 AND c.post_id = $2`, comment, post).Scan(&author, &postAuthor); err != nil {
		return notFound(err)
	}
	if user != author && user != postAuthor {
		return ErrForbidden
	}
	_, err := s.DB.Exec(ctx, `DELETE FROM post_comments WHERE id = $1`, comment)
	return err
}
