'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Copy, Search } from 'lucide-react';
import BuildCard from '@/components/BuildCard';
import BuildForm from '@/components/BuildForm';
import SaveButton from '@/components/SaveButton';
import { Empty, ErrorState, Note, PageHeader, Pager, SignInPrompt, Skeleton } from '@/components/ui';
import { api, type Build } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useGames, usePublicBuilds } from '@/lib/queries';

function Explore() {
  const router = useRouter();
  const params = useSearchParams();
  const { signedIn, ready } = useAuth();
  // "New build" in the My Builds sidebar opens the build form here (?new=1).
  const creating = params.get('new') !== null;
  const [game, setGame] = useState(params.get('game') || '');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const games = useGames();
  const builds = usePublicBuilds(game, q, page);
  const copy = useMutation({
    mutationFn: (id: string) => api<Build>(`/builds/${id}/duplicate`, { method: 'POST' }),
    onSuccess: (b) => router.push(`/builds/${b.id}`),
  });

  return (
    <>
      <PageHeader title="Explore Builds" sub="Builds other players have published. Copy one into Build Lab to change it." />
      {creating && ready && (
        <div style={{ marginBottom: 18 }}>
          {signedIn
            ? <BuildForm onDone={() => router.replace('/builds')} onSaved={(id) => router.push(`/builds/${id}`)} />
            : <SignInPrompt what="create builds" />}
        </div>
      )}
      <Note>Ratings and reviews arrive with moderation in phase P6.</Note>
      <div className="toolbar2">
        <label className="field" style={{ flex: 1, maxWidth: 360 }}>
          <Search className="i sm" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search builds" aria-label="Search builds" />
        </label>
        <select className="input" style={{ width: 220 }} value={game} onChange={(e) => { setGame(e.target.value); setPage(1); }} aria-label="Game">
          <option value="">All games</option>
          {games.data?.data.map((g) => <option key={g.id} value={g.slug}>{g.name}</option>)}
        </select>
      </div>
      {copy.error && <ErrorState error={copy.error} />}
      {builds.isLoading ? <Skeleton rows={4} /> : builds.error ? <ErrorState error={builds.error} retry={builds.refetch} /> :
        builds.data!.data.length === 0 ? <Empty title="No public builds yet">Publish one of yours from Build Lab.</Empty> : (
          <>
            <div className="grid3">
              {builds.data!.data.map((b) => (
                <BuildCard key={b.id} b={b}>
                  {signedIn && !b.is_owner && <SaveButton b={b} small />}
                  {signedIn && !b.is_owner && (
                    <button className="btn-ghost sm" disabled={copy.isPending} onClick={() => copy.mutate(b.id)}><Copy className="i sm" /> Copy to my builds</button>
                  )}
                </BuildCard>
              ))}
            </div>
            <Pager page={page} perPage={12} total={builds.data!.total} onPage={setPage} />
          </>
        )}
    </>
  );
}

export default function BuildsPage() {
  return <Suspense fallback={<Skeleton />}><Explore /></Suspense>;
}
