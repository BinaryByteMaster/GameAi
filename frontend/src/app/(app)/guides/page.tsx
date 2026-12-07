'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Search } from 'lucide-react';
import { Empty, ErrorState, PageHeader, Panel, Provenance, Skeleton } from '@/components/ui';
import { useGames, useGuides } from '@/lib/queries';

function Guides() {
  const params = useSearchParams();
  const [game, setGame] = useState(params.get('game') || '');
  const [patch, setPatch] = useState('');
  const [q, setQ] = useState('');
  const games = useGames();
  const guides = useGuides(game, patch, q);

  return (
    <>
      <PageHeader title="Guides" sub="Guides with their source and the patch they were written for." />
      <div className="toolbar2">
        <label className="field" style={{ flex: 1, maxWidth: 360 }}>
          <Search className="i sm" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search guides" aria-label="Search guides" />
        </label>
        <select className="input" style={{ width: 220 }} value={game} onChange={(e) => setGame(e.target.value)} aria-label="Game">
          <option value="">All games</option>
          {games.data?.data.map((g) => <option key={g.id} value={g.slug}>{g.name}</option>)}
        </select>
        <input className="input" style={{ width: 160 }} value={patch} onChange={(e) => setPatch(e.target.value)} placeholder="Patch, e.g. 14.24" aria-label="Patch" />
      </div>
      {guides.isLoading ? <Skeleton rows={4} /> : guides.error ? <ErrorState error={guides.error} retry={guides.refetch} /> :
        guides.data!.data.length === 0 ? <Empty title="No guides match" /> : (
          <div className="grid2">
            {guides.data!.data.map((g) => (
              <Panel key={g.id} title={g.title}>
                <div className="pad">
                  <p>{g.summary}</p>
                  <Provenance p={{ ...g, patch: g.patch }} />
                </div>
              </Panel>
            ))}
          </div>
        )}
    </>
  );
}

export default function GuidesPage() {
  return <Suspense fallback={<Skeleton />}><Guides /></Suspense>;
}
