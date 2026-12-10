'use client';

import { Suspense } from 'react';
import GameHub from '@/components/posts/GameHub';
import { Skeleton } from '@/components/ui';

// Game Hub: the community page where players share posts (builds, tips, strategies, questions).
export default function GameHubPage() {
  return <Suspense fallback={<Skeleton rows={4} />}><GameHub /></Suspense>;
}
