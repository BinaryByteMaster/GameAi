'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import BuildCard from '@/components/BuildCard';
import { Empty, ErrorState, Note, PageHeader, Panel, Provenance, Skeleton } from '@/components/ui';
import { useCharacters, useGame, usePublicBuilds } from '@/lib/queries';

export default function CharactersPage() {
  const { id } = useParams<{ id: string }>();
  const game = useGame(id);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const chars = useCharacters(id, q);
  const builds = usePublicBuilds(id);
  const picked = chars.data?.data.find((c) => c.id === sel) || chars.data?.data[0];
  const related = builds.data?.data.filter((b) => b.character === picked?.name) || [];

  return (
    <>
      <PageHeader title="Characters" sub={game.data ? `${game.data.name} characters, base stats and related builds.` : undefined}>
        <Link className="btn-ghost" href={`/games/${id}`}><ArrowLeft className="i sm" /> Back to game</Link>
      </PageHeader>
      <Note>Abilities appear here after the data collector runs (phase P3). Static data does not include every passive, so gaps are shown, not guessed.</Note>
      <div className="toolbar2">
        <label className="field" style={{ flex: 1, maxWidth: 360 }}>
          <Search className="i sm" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search characters" aria-label="Search characters" />
        </label>
      </div>
      {chars.isLoading ? <Skeleton rows={4} /> : chars.error ? <ErrorState error={chars.error} retry={chars.refetch} /> :
        chars.data!.data.length === 0 ? <Empty title="No characters match" /> : (
          <div className="grid2">
            <Panel title="Roster">
              <div className="pad" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {chars.data!.data.map((c) => (
                  <button key={c.id} className={`chip ${picked?.id === c.id ? 'active' : ''}`} onClick={() => setSel(c.id)} aria-pressed={picked?.id === c.id}>{c.name}</button>
                ))}
              </div>
            </Panel>
            {picked && (
              <Panel title={`${picked.name}${picked.title ? `, ${picked.title}` : ''}`}>
                <div className="pad">
                  <p className="muted">Roles: {picked.roles.join(', ') || 'unknown'}</p>
                  <table className="table" style={{ marginTop: 8 }}>
                    <tbody>{Object.entries(picked.stats).map(([k, v]) => <tr key={k}><td>{k.replace(/_/g, ' ')}</td><td>{v}</td></tr>)}</tbody>
                  </table>
                  <Provenance p={picked} />
                  <h3 style={{ margin: '16px 0 8px', fontSize: 18 }}>Builds for {picked.name}</h3>
                  {related.length === 0 ? <p className="muted">No public builds for {picked.name} yet.</p> : <div className="stack">{related.map((b) => <BuildCard key={b.id} b={b} />)}</div>}
                </div>
              </Panel>
            )}
          </div>
        )}
    </>
  );
}
