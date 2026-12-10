'use client';

import { useParams } from 'next/navigation';
import { Suspense } from 'react';
import GameHub from '@/components/posts/GameHub';
import { ErrorState, Skeleton } from '@/components/ui';
import { useGame } from '@/lib/queries';

// One game's hub: the posts and builds players have shared for it.
export default function GameHubGamePage() {
  const { id } = useParams<{ id: string }>();
  const game = useGame(id);
  if (game.isLoading) return <Skeleton rows={5} />;
  if (game.error) return <ErrorState error={game.error} retry={game.refetch} />;
  return <Suspense fallback={<Skeleton rows={4} />}><GameHub game={game.data!} /></Suspense>;
}
