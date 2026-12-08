package store

import (
	"context"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
)

type Notification struct {
	ID         uuid.UUID  `json:"id"`
	Type       string     `json:"type"`
	Title      string     `json:"title"`
	Body       *string    `json:"body"`
	TargetPath *string    `json:"target_path"`
	CreatedAt  time.Time  `json:"created_at"`
	ReadAt     *time.Time `json:"read_at"`
}

var notifTypes = map[string]bool{"game_patch": true, "build_affected": true, "announcement": true}

// Internal pages a notification may link to. Anything else is dropped.
var safePath = regexp.MustCompile(`^/(games|builds|my-builds|saved-builds|guides|assistant|settings|profile)(/[A-Za-z0-9_-]+)*/?(\?[A-Za-z0-9_=&.-]*)?$`)

// ValidTarget reports whether p is an internal path notifications may open.
func ValidTarget(p string) bool {
	return p == "/" || (safePath.MatchString(p) && !strings.HasPrefix(p, "//"))
}

// CreateNotification is for trusted server code only (never from request bodies).
func (s *Store) CreateNotification(ctx context.Context, user uuid.UUID, typ, title, body, target string) error {
	if !notifTypes[typ] {
		return fmt.Errorf("%w: notification type", ErrInvalid)
	}
	var tp, b *string
	if target != "" {
		if !ValidTarget(target) {
			return fmt.Errorf("%w: notification target", ErrInvalid)
		}
		tp = &target
	}
	if body != "" {
		b = &body
	}
	_, err := s.DB.Exec(ctx, `INSERT INTO notifications (user_id, type, title, body, target_path) VALUES ($1, $2, $3, $4, $5)`, user, typ, title, b, tp)
	return err
}

// NotifyPatchPublished tells users with builds (own or saved) for the game about a new patch,
// and tells owners whose builds were saved on an older patch that those builds may be affected.
func (s *Store) NotifyPatchPublished(ctx context.Context, gameID uuid.UUID, version string) error {
	var slug, name string
	if err := s.DB.QueryRow(ctx, `SELECT slug, name FROM games WHERE id = $1`, gameID).Scan(&slug, &name); err != nil {
		return notFound(err)
	}
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `INSERT INTO notifications (user_id, type, title, body, target_path)
	  SELECT DISTINCT u, 'game_patch', $2, $3, $4 FROM (
	    SELECT owner_id AS u FROM builds WHERE game_id = $1
	    UNION SELECT sb.user_id FROM saved_builds sb JOIN builds b ON b.id = sb.build_id WHERE b.game_id = $1) x`,
		gameID, fmt.Sprintf("%s patch %s is out", name, version), "See what changed in the new patch.", "/games/"+slug); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO notifications (user_id, type, title, body, target_path)
	  SELECT b.owner_id, 'build_affected', left('Patch ' || $2 || ' may affect "' || b.title || '"', 120),
	         'This build was saved on an older patch. Check its items.', '/builds/' || b.id
	  FROM builds b JOIN build_versions v ON v.build_id = b.id AND v.version = b.current_version
	  WHERE b.game_id = $1 AND v.patch IS DISTINCT FROM $2`, gameID, version); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Store) ListNotifications(ctx context.Context, user uuid.UUID, limit int) ([]Notification, int, error) {
	var unread int
	if err := s.DB.QueryRow(ctx, `SELECT count(*) FROM notifications WHERE user_id = $1 AND read_at IS NULL`, user).Scan(&unread); err != nil {
		return nil, 0, err
	}
	rows, err := s.DB.Query(ctx, `SELECT id, type, title, body, target_path, created_at, read_at FROM notifications
	  WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`, user, limit)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []Notification{}
	for rows.Next() {
		var n Notification
		if err := rows.Scan(&n.ID, &n.Type, &n.Title, &n.Body, &n.TargetPath, &n.CreatedAt, &n.ReadAt); err != nil {
			return nil, 0, err
		}
		out = append(out, n)
	}
	return out, unread, rows.Err()
}

func (s *Store) MarkNotificationRead(ctx context.Context, user, id uuid.UUID) error {
	tag, err := s.DB.Exec(ctx, `UPDATE notifications SET read_at = coalesce(read_at, now()) WHERE id = $1 AND user_id = $2`, id, user)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) MarkAllNotificationsRead(ctx context.Context, user uuid.UUID) error {
	_, err := s.DB.Exec(ctx, `UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL`, user)
	return err
}
