'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { api, type Build } from '@/lib/api';

/** Bookmark a build into the user's Saved Builds, or remove it. */
export default function SaveButton({ b, small }: { b: Build; small?: boolean }) {
  const qc = useQueryClient();
  const toggle = useMutation({
    mutationFn: () => api<void>(`/builds/${b.id}/save`, { method: b.is_saved ? 'DELETE' : 'PUT' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['saved-builds'] });
      qc.invalidateQueries({ queryKey: ['build', b.id] });
      qc.invalidateQueries({ queryKey: ['builds'] });
    },
  });
  const Icon = b.is_saved ? BookmarkCheck : Bookmark;
  return (
    <button
      className={b.is_saved ? `btn-primary${small ? ' sm2' : ''}` : `btn-ghost${small ? ' sm' : ''}`}
      aria-pressed={b.is_saved}
      disabled={toggle.isPending}
      onClick={() => toggle.mutate()}
      title={toggle.error ? 'Could not update. Try again.' : undefined}
    >
      <Icon className="i sm" /> {b.is_saved ? 'Saved' : 'Save'}
    </button>
  );
}
