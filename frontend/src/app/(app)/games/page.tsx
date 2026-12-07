'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Search } from 'lucide-react';
import { Empty, ErrorState, GameArt, GameBadge, PageHeader, Skeleton, SupportPill } from '@/components/ui';
import { useGames } from '@/lib/queries';

const CAP_LABELS: Record<string, string> = {
  items: 'Items', characters: 'Characters', builds: 'Builds', guides: 'Guides', optimizer: 'Optimizer', simulator: 'Simulator', analytics: 'Analytics', blueprints: 'Blueprints',
};

export default function GamesPage() {
  const [q, setQ] = useState('');
  const [support, setSupport] = useState('');
  const games = useGames(q, support);

  return (
    <>
      <PageHeader title="Game Hub" sub="Games and what GameAkashic AI can do for each. League of Legends is the first fully supported game; others are planned and labeled that way." />
      <div className="toolbar2">
        <label className="field" style={{ flex: 1, maxWidth: 380 }}>
          <Search className="i sm" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search games or genres" aria-label="Search games" />
        </label>
        {[['', 'All'], ['partial', 'Supported'], ['planned', 'Planned']].map(([k, l]) => (
          <button key={k} className={`chip ${support === k ? 'active' : ''}`} onClick={() => setSupport(k)} aria-pressed={support === k}>{l}</button>
        ))}
      </div>
      {games.isLoading ? <Skeleton rows={4} /> : games.error ? <ErrorState error={games.error} retry={games.refetch} /> :
        games.data!.data.length === 0 ? <Empty title="No games match">Try a different search.</Empty> : (
          <div className="tile-grid">
            {games.data!.data.map((g) => (
              <Link key={g.id} href={`/games/${g.slug}`} className="gtile2">
                <div className="top"><GameArt slug={g.slug} /></div>
                <div className="body">
                  <h3><GameBadge slug={g.slug} name={g.name} size={34} />{g.name}</h3>
                  <div><SupportPill level={g.support_level} /> <small className="muted">{g.genre}{g.studio ? ` · ${g.studio}` : ''}</small></div>
                  <p>{g.description}</p>
                  <div>
                    {Object.entries(g.capabilities).length === 0 ? <small className="muted">No features yet</small> :
                      Object.entries(g.capabilities).map(([k, on]) => <span key={k} className={`cap ${on ? '' : 'off'}`}>{CAP_LABELS[k] || k}</span>)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
    </>
  );
}
