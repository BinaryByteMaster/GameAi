'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Layers } from 'lucide-react';
import type { HistoryProps } from '@/components/chat/ChatSidebar';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useMyBuilds } from '@/lib/queries';

/**
 * My Builds as a sidebar history on Explore Builds (/builds and /builds/<id>), like
 * Ask AI's chat history: newest first, open, rename, delete, share as a Game Hub post.
 * Returns nothing on other pages.
 */
export function useBuildHistory(): { history?: HistoryProps; onNew?: () => void } {
  const path = usePathname() || '/';
  const router = useRouter();
  const qc = useQueryClient();
  const { signedIn } = useAuth();
  const on = path === '/builds' || path.startsWith('/builds/');
  const mine = useMyBuilds(signedIn && on);
  if (!on) return {};

  const active = path.startsWith('/builds/') ? path.slice('/builds/'.length).split('/')[0] : null;
  const list = mine.data?.data;
  const refresh = (id: string) => {
    qc.invalidateQueries({ queryKey: ['my-builds'] });
    qc.invalidateQueries({ queryKey: ['builds'] });
    qc.invalidateQueries({ queryKey: ['build', id] });
  };

  return {
    onNew: () => router.push('/builds?new=1'),
    history: {
      label: 'My Builds',
      noun: 'build',
      Icon: Layers,
      sessions: list?.map((b) => ({ id: b.id, title: b.title, updated_at: b.updated_at, hint: b.game.name })),
      loading: mine.isLoading,
      total: mine.data?.total || 0,
      active,
      onOpen: (id) => router.push(`/builds/${id}`),
      onRename: async (id, title) => {
        await api(`/builds/${id}`, { method: 'PATCH', json: { title } });
        refresh(id);
      },
      onDelete: async (id) => {
        await api(`/builds/${id}`, { method: 'DELETE' });
        if (active === id) router.push('/builds');
        qc.removeQueries({ queryKey: ['build', id] });
        qc.invalidateQueries({ queryKey: ['my-builds'] });
        qc.invalidateQueries({ queryKey: ['builds'] });
        qc.invalidateQueries({ queryKey: ['posts'] });
      },
      onShare: (id) => router.push(`/games?share=1&build=${id}`),
      deleteText: (t) => `“${t}”, its versions and photos will be deleted. Posts that shared it stay, without the build. This can’t be undone.`,
      // The list holds the newest 100; the rest are in Build Lab.
      onViewAll: () => router.push('/my-builds'),
      showingAll: false,
    },
  };
}
