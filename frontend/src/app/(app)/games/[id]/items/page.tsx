'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { Empty, ErrorState, PageHeader, Pager, Panel, Provenance, Skeleton } from '@/components/ui';
import { useGame, useItems } from '@/lib/queries';

const TAGS = ['Damage', 'CriticalStrike', 'AttackSpeed', 'SpellDamage', 'Health', 'Armor'];
const label = (k: string) => k.replace(/_/g, ' ').replace(/\bpct\b/, '%');
const fmt = (k: string, v: number) => (k.endsWith('_pct') || k === 'crit_chance' || k === 'attack_speed' ? `${Math.round(v * 100)}%` : String(v));

export default function ItemsPage() {
  const { id } = useParams<{ id: string }>();
  const game = useGame(id);
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [page, setPage] = useState(1);
  const items = useItems(id, q, tag, page, 12);

  return (
    <>
      <PageHeader title="Item Explorer" sub={game.data ? `${game.data.name} items for the current patch${game.data.current_version ? ` (${game.data.current_version})` : ''}.` : undefined}>
        <Link className="btn-ghost" href={`/games/${id}`}><ArrowLeft className="i sm" /> Back to game</Link>
      </PageHeader>
      <div className="toolbar2">
        <label className="field" style={{ flex: 1, maxWidth: 360 }}>
          <Search className="i sm" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search items" aria-label="Search items" />
        </label>
        {['', ...TAGS].map((t) => (
          <button key={t} className={`chip ${tag === t ? 'active' : ''}`} aria-pressed={tag === t} onClick={() => { setTag(t); setPage(1); }}>{t || 'All'}</button>
        ))}
      </div>
      {items.isLoading ? <Skeleton rows={6} /> : items.error ? <ErrorState error={items.error} retry={items.refetch} /> :
        items.data!.data.length === 0 ? <Empty title="No items match">Try another search or tag.</Empty> : (
          <>
            <div className="grid3">
              {items.data!.data.map((it) => (
                <Panel key={it.id} title={it.name}>
                  <div className="pad">
                    <p><b style={{ color: 'var(--gold)' }}>{it.cost != null ? `${it.cost} gold` : 'Cost unknown'}</b></p>
                    <div className="kv" style={{ margin: '8px 0' }}>
                      {Object.entries(it.stats).map(([k, v]) => <span key={k}>+{fmt(k, v)} {label(k)}</span>)}
                    </div>
                    {it.effects.map((e, i) => <p key={i} className="muted" style={{ fontSize: 13 }}>{e.text}</p>)}
                    {it.builds_from.length > 0 && <p style={{ fontSize: 13, marginTop: 6 }}>Builds from: {it.builds_from.join(', ')}</p>}
                    <Provenance p={it} />
                  </div>
                </Panel>
              ))}
            </div>
            <Pager page={page} perPage={12} total={items.data!.total} onPage={setPage} />
          </>
        )}
    </>
  );
}
