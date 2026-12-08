package store

import (
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

type ChatSession struct {
	ID        uuid.UUID `json:"id"`
	Title     string    `json:"title"`
	Game      *string   `json:"game"`
	Patch     *string   `json:"patch"`
	UpdatedAt time.Time `json:"updated_at"`
}

type ChatMessage struct {
	ID        uuid.UUID       `json:"id"`
	Role      string          `json:"role"`
	Content   string          `json:"content"`
	Citations json.RawMessage `json:"citations"`
	Provider  *string         `json:"provider"`
	IsMock    bool            `json:"is_mock"`
	CreatedAt time.Time       `json:"created_at"`
}

// OpenSession returns the owner's session, or creates one when id is nil.
func (s *Store) OpenSession(ctx context.Context, owner uuid.UUID, id *uuid.UUID, gameID *uuid.UUID, patch *string, title string) (uuid.UUID, error) {
	if id != nil {
		var got uuid.UUID
		// Keep the conversation's game and patch in step with what the user picked.
		err := s.DB.QueryRow(ctx, `UPDATE chat_sessions SET updated_at = now(), game_id = $3, patch = $4
		  WHERE id = $1 AND owner_id = $2 RETURNING id`, *id, owner, gameID, patch).Scan(&got)
		return got, notFound(err)
	}
	if len([]rune(title)) > 60 {
		title = string([]rune(title)[:60]) + "…"
	}
	var nid uuid.UUID
	err := s.DB.QueryRow(ctx, `INSERT INTO chat_sessions (owner_id, game_id, patch, title) VALUES ($1, $2, $3, $4) RETURNING id`,
		owner, gameID, patch, title).Scan(&nid)
	return nid, err
}

func (s *Store) AddMessage(ctx context.Context, session uuid.UUID, role, content string, citations json.RawMessage, provider string, mock bool) error {
	if len(citations) == 0 {
		citations = json.RawMessage(`[]`)
	}
	var prov *string
	if provider != "" {
		prov = &provider
	}
	_, err := s.DB.Exec(ctx, `INSERT INTO chat_messages (session_id, role, content, citations, provider, is_mock) VALUES ($1, $2, $3, $4, $5, $6)`,
		session, role, content, citations, prov, mock)
	return err
}

func (s *Store) ListSessions(ctx context.Context, owner uuid.UUID, limit, offset int) ([]ChatSession, int, error) {
	var total int
	if err := s.DB.QueryRow(ctx, `SELECT count(*) FROM chat_sessions WHERE owner_id = $1`, owner).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.DB.Query(ctx, `SELECT s.id, s.title, g.slug, s.patch, s.updated_at FROM chat_sessions s
	  LEFT JOIN games g ON g.id = s.game_id WHERE s.owner_id = $1 ORDER BY s.updated_at DESC LIMIT $2 OFFSET $3`, owner, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	var out []ChatSession
	for rows.Next() {
		var c ChatSession
		if err := rows.Scan(&c.ID, &c.Title, &c.Game, &c.Patch, &c.UpdatedAt); err != nil {
			return nil, 0, err
		}
		out = append(out, c)
	}
	return out, total, rows.Err()
}

// RenameSession changes a conversation's title (owner only).
func (s *Store) RenameSession(ctx context.Context, owner, id uuid.UUID, title string) error {
	tag, err := s.DB.Exec(ctx, `UPDATE chat_sessions SET title = $3 WHERE id = $1 AND owner_id = $2`, id, owner, title)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

// DeleteSession removes a conversation and its messages (owner only).
func (s *Store) DeleteSession(ctx context.Context, owner, id uuid.UUID) error {
	tag, err := s.DB.Exec(ctx, `DELETE FROM chat_sessions WHERE id = $1 AND owner_id = $2`, id, owner)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) ListMessages(ctx context.Context, owner, session uuid.UUID) ([]ChatMessage, error) {
	var ok bool
	if err := s.DB.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM chat_sessions WHERE id = $1 AND owner_id = $2)`, session, owner).Scan(&ok); err != nil {
		return nil, err
	}
	if !ok {
		return nil, ErrNotFound
	}
	rows, err := s.DB.Query(ctx, `SELECT id, role, content, citations, provider, is_mock, created_at FROM chat_messages
	  WHERE session_id = $1 ORDER BY created_at LIMIT 500`, session)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []ChatMessage
	for rows.Next() {
		var m ChatMessage
		if err := rows.Scan(&m.ID, &m.Role, &m.Content, &m.Citations, &m.Provider, &m.IsMock, &m.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, m)
	}
	return out, rows.Err()
}
