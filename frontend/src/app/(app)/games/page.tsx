'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import BuildCard from '@/components/BuildCard';
import SaveButton from '@/components/SaveButton';
import { Empty, ErrorState, GameBadge, PageHeader, Pager, Skeleton } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useGames, usePublicBuilds } from '@/lib/queries';

// Game Hub: the community page where players publish and share their builds and setups.
export default function GameHubPage() {
  const { signedIn } = useAuth();
  const [game, setGame] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const games = useGames();
  const builds = usePublicBuilds(game, q, page);

  return (
    <>
      <PageHeader title="Game Hub" sub="Builds and setups that players publish and share. Find one to copy, or share your own.">
        <Link className="btn-primary" href={signedIn ? (game ? `/my-builds?new=${game}` : '/my-builds?new=league-of-legends') : '/login'}><Plus className="i sm" /> Share a build</Link>
      </PageHeader>

      <div className="toolbar2" aria-label="Games">
        <button className={`chip ${game === '' ? 'active' : ''}`} aria-pressed={game === ''} onClick={() => { setGame(''); setPage(1); }}>All games</button>
        {games.data?.data.map((g) => (
          <button key={g.id} className={`chip ${game === g.slug ? 'active' : ''}`} aria-pressed={game === g.slug} onClick={() => { setGame(g.slug); setPage(1); }}>
            <GameBadge slug={g.slug} name={g.name} size={20} /> {g.name}
          </button>
        ))}
      </div>
      <div className="toolbar2">
        <label className="field" style={{ flex: 1, maxWidth: 380 }}>
          <Search className="i sm" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search builds and setups" aria-label="Search builds" />
        </label>
        {game && <Link className="link" href={`/games/${game}`}>Open this game&apos;s hub</Link>}
      </div>

      {builds.isLoading ? <Skeleton rows={4} /> : builds.error ? <ErrorState error={builds.error} retry={builds.refetch} /> :
        builds.data!.data.length === 0 ? (
          <Empty title="Nothing shared yet" action={<Link className="btn-primary" href={signedIn ? (game ? `/my-builds?new=${game}` : '/my-builds?new=league-of-legends') : '/login'}><Plus className="i sm" /> Share the first one</Link>}>
            Builds that players publish from Build Lab show up here.
          </Empty>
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
