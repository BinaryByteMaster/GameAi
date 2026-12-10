'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, Boxes, Plus, Search } from 'lucide-react';
import BuildCard from '@/components/BuildCard';
import SaveButton from '@/components/SaveButton';
import { Empty, ErrorState, GameBadge, PageHeader, Pager, Skeleton } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useGame, usePublicBuilds } from '@/lib/queries';

// One game's hub: the builds and setups players have shared for it.
export default function GameHubGamePage() {
  const { id } = useParams<{ id: string }>();
  const { signedIn } = useAuth();
  const game = useGame(id);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const builds = usePublicBuilds(id, q, page);

  if (game.isLoading) return <Skeleton rows={5} />;
  if (game.error) return <ErrorState error={game.error} retry={game.refetch} />;
  const g = game.data!;

  return (
    <>
      <PageHeader
        title={<span style={{ display: 'flex', gap: 12, alignItems: 'center' }}><GameBadge slug={g.slug} name={g.name} size={44} />{g.name} builds</span>}
        sub={`Builds and setups players have shared for ${g.name}.`}
      >
        <Link className="btn-ghost" href="/games"><ArrowLeft className="i sm" /> All games</Link>
        {g.capabilities.items && <Link className="btn-ghost" href={`/games/${id}/items`}><Boxes className="i sm" /> Items</Link>}
        <Link className="btn-primary" href={signedIn ? `/my-builds?new=${id}` : '/login'}><Plus className="i sm" /> Share a {g.build_template?.noun || 'build'}</Link>
      </PageHeader>

      <div className="toolbar2">
        <label className="field" style={{ flex: 1, maxWidth: 380 }}>
          <Search className="i sm" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={`Search ${g.name} builds`} aria-label="Search builds" />
        </label>
      </div>

      {builds.isLoading ? <Skeleton rows={4} /> : builds.error ? <ErrorState error={builds.error} retry={builds.refetch} /> :
        builds.data!.data.length === 0 ? (
          <Empty title={`No ${g.name} builds shared yet`}>Builds that players publish from Build Lab show up here.</Empty>
        ) : (
          <>
            <div className="grid3">
              {builds.data!.data.map((b) => (
                <BuildCard key={b.id} b={b}>{signedIn && !b.is_owner && <SaveButton b={b} small />}</BuildCard>
              ))}
            </div>
            <Pager page={page} perPage={12} total={builds.data!.total} onPage={setPage} />
          </>
        )}
    </>
  );
}
