package store

import (
	"context"

	"github.com/google/uuid"
)

// DeleteAccount removes everything the app stores about a user. Deleting the profile
// cascades to their builds (and versions, items and reviews), chats and messages, jobs,
// saved builds and notifications. Other players' copies of their builds keep existing
// but lose the link back (forked_from is set to NULL).
//
// When the database is the Supabase database itself (it has auth.users), the sign-in
// record is deleted in the same transaction and authDeleted is true.
func (s *Store) DeleteAccount(ctx context.Context, id uuid.UUID) (found, authDeleted bool, err error) {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return false, false, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	tag, err := tx.Exec(ctx, `DELETE FROM profiles WHERE id = $1`, id)
	if err != nil {
		return false, false, err
	}
	found = tag.RowsAffected() > 0

	var hasAuth bool
	if err := tx.QueryRow(ctx, `SELECT to_regclass('auth.users') IS NOT NULL`).Scan(&hasAuth); err != nil {
		return false, false, err
	}
	if hasAuth {
		tag, err := tx.Exec(ctx, `DELETE FROM auth.users WHERE id = $1`, id)
		if err != nil {
			return false, false, err
		}
		authDeleted = tag.RowsAffected() > 0
	}
	if err := tx.Commit(ctx); err != nil {
		return false, false, err
	}
	return found, authDeleted, nil
}
