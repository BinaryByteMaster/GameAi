'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { Empty, ErrorState, PageHeader, Pager, Panel, Provenance, Skeleton } from '@/components/ui';
import type { Item } from '@/lib/api';
import { useCharacters, useGame, useItemCategories, useItems } from '@/lib/queries';

const PER_PAGE = 48;
// Stat-type filters for League (tags from the League of Legends Wiki item grid).
const LOL_TAGS = ['Attack Damage', 'Critical Strike', 'Attack Speed', 'Ability Power', 'Armor', 'Magic Resistance', 'Health & Regeneration', 'Movement'];
const CURRENCY: Record<string, string> = { 'league-of-legends': 'gold', 'dota-2': 'gold', valorant: 'credits' };

const label = (k: string) => k.replace(/_pct$/, '').replace(/_/g, ' ');
const fmt = (k: string, v: number) => (k.endsWith('_pct') ? `${Math.round(v * 1000) / 10}%` : String(v));

function costText(it: Item, currency?: string) {
  if (!currency) return null;
  if (it.cost == null) return 'Not sold';
  return it.cost === 0 ? 'Free' : `${it.cost.toLocaleString()} ${currency}`;
}

function ItemCard({ it, currency }: { it: Item; currency?: string }) {
  const cost = costText(it, currency);
  return (
    <Panel title={it.name}>
      <div className="pad">
        {cost && <p><b style={{ color: 'var(--gold)' }}>{cost}</b></p>}
        {Object.keys(it.stats).length > 0 && (
          <div className="kv" style={{ margin: '8px 0' }}>
            {Object.entries(it.stats).map(([k, v]) => <span key={k}>+{fmt(k, v)} {label(k)}</span>)}
          </div>
        )}
        {it.effects.length > 0 && <p className="muted" style={{ fontSize: 13 }}>{it.effects.map((e) => e.text).join(' · ')}</p>}
        {it.builds_from.length > 0 && <p style={{ fontSize: 13, marginTop: 6 }}>Builds from: {it.builds_from.join(', ')}</p>}
      </div>
    </Panel>
  );
}

function ItemTile({ it, currency }: { it: Item; currency?: string }) {
  const cost = costText(it, currency);
  return (
    <div className="item-tile">
      <b>{it.name}</b>
      {cost && <small>{cost}</small>}
    </div>
  );
}

const CHARACTERS = 'Characters';

// The game's roster, shown as a tab next to the item sections.
function CharactersView({ game }: { game: string }) {
  const chars = useCharacters(game);
  if (chars.isLoading) return <Skeleton rows={4} />;
  if (chars.error) return <ErrorState error={chars.error} retry={chars.refetch} />;
  const list = chars.data!.data;
  if (list.length === 0) return <Empty title="No characters yet" />;
  return (
    <>
      <div className="grid3">
        {list.map((c) => (
          <Panel key={c.id} title={c.name}>
            <div className="pad">
              {c.title && <p className="muted" style={{ marginBottom: 6 }}>{c.title}</p>}
              {c.roles.length > 0 && <div className="kv" style={{ marginBottom: 8 }}>{c.roles.map((r) => <span key={r}>{r}</span>)}</div>}
              <div className="kv">{Object.entries(c.stats).map(([k, v]) => <span key={k}>{label(k)} {v}</span>)}</div>
              <p style={{ marginTop: 10 }}><Link className="link" href={`/games/${game}/characters`}>Details and builds <ArrowRight className="i" /></Link></p>
            </div>
          </Panel>
        ))}
      </div>
      <Provenance p={list[0]} />
    </>
  );
}

export default function ItemsPage() {
  const { id } = useParams<{ id: string }>();
  const game = useGame(id);
  const cats = useItemCategories(id);
  const [section, setSection] = useState('');
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [page, setPage] = useState(1);

  // Sections in category order, each with its categories and item count.
  const sections = useMemo(() => {
    const out: { name: string; count: number; cats: { name: string; count: number }[] }[] = [];
    for (const c of cats.data?.data ?? []) {
      let s = out.find((x) => x.name === c.section);
      if (!s) out.push((s = { name: c.section, count: 0, cats: [] }));
      s.count += c.count;
      s.cats.push({ name: c.name, count: c.count });
    }
    return out;
  }, [cats.data]);
  const hasChars = !!game.data?.capabilities?.characters;
  const activeSection = section || sections[0]?.name || (hasChars ? CHARACTERS : '');
  const showChars = activeSection === CHARACTERS;
  const current = sections.find((s) => s.name === activeSection);
  const searching = q.trim() !== '' && !showChars;
  const tabs = [...sections.map((s) => ({ name: s.name, count: s.count as number | null })), ...(hasChars ? [{ name: CHARACTERS, count: null }] : [])];

  // A search looks through every section; otherwise show the chosen section/category.
  const items = useItems(showChars ? '' : id, {
    q, tag, page, perPage: PER_PAGE,
    section: searching ? '' : activeSection,
    category: searching ? '' : category,
  });
  const slug = game.data?.slug ?? id;
  const currency = CURRENCY[slug];
  const reset = () => setPage(1);

  // Group the page's items under their category headings (the API returns them in category order).
  const groups = useMemo(() => {
    const out: { key: string; title: string; items: Item[] }[] = [];
    for (const it of items.data?.data ?? []) {
      const title = searching && sections.length > 1 ? `${it.section} · ${it.category}` : it.category ?? 'Other';
      const last = out[out.length - 1];
      if (last && last.title === title) last.items.push(it);
      else out.push({ key: `${title}-${out.length}`, title, items: [it] });
    }
    return out;
  }, [items.data, searching, sections.length]);

  const first = items.data?.data[0];

  return (
    <>
      <PageHeader title="Item Explorer" sub={game.data ? `${game.data.name} ${hasChars ? 'items and characters' : 'items'}, grouped by category${game.data.current_version ? ` (${game.data.current_version})` : ''}.` : undefined}>
        <Link className="btn-ghost" href={`/games/${id}`}><ArrowLeft className="i sm" /> Back to game</Link>
      </PageHeader>

      {tabs.length > 1 && (
        <div className="seg" role="tablist" aria-label="Item type">
          {tabs.map((s) => (
            <button key={s.name} role="tab" aria-selected={activeSection === s.name && !searching} className={activeSection === s.name && !searching ? 'active' : ''}
              onClick={() => { setSection(s.name); setCategory(''); setQ(''); reset(); }}>
              {s.name} {s.count != null && <small>{s.count}</small>}
            </button>
          ))}
        </div>
      )}

      {showChars ? <CharactersView game={id} /> : <>

      <div className="toolbar2">
        <label className="field" style={{ flex: 1, maxWidth: 360 }}>
          <Search className="i sm" />
          <input value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder={`Search all ${game.data?.name ?? ''} items`} aria-label="Search items" />
        </label>
        {slug === 'league-of-legends' && (
          <select className="input" style={{ width: 210 }} value={tag} onChange={(e) => { setTag(e.target.value); reset(); }} aria-label="Stat type">
            <option value="">Any stat</option>
            {LOL_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        )}
      </div>

      {!searching && current && current.cats.length > 1 && (
        <div className="toolbar2 cat-chips" aria-label="Categories">
          <button className={`chip ${category === '' ? 'active' : ''}`} aria-pressed={category === ''} onClick={() => { setCategory(''); reset(); }}>
            All <small>{current.count}</small>
          </button>
          {current.cats.map((c) => (
            <button key={c.name} className={`chip ${category === c.name ? 'active' : ''}`} aria-pressed={category === c.name} onClick={() => { setCategory(c.name); reset(); }}>
              {c.name} <small>{c.count}</small>
            </button>
          ))}
        </div>
      )}

      {items.isLoading || cats.isLoading ? <Skeleton rows={6} /> : items.error ? <ErrorState error={items.error} retry={items.refetch} /> :
        items.data!.data.length === 0 ? <Empty title="No items match">Try another search, category or stat.</Empty> : (
          <>
            {groups.map((g) => {
              const rich = g.items.some((it) => Object.keys(it.stats).length > 0 || it.effects.length > 0 || it.builds_from.length > 0);
              return (
                <section key={g.key} className="item-group">
                  <h3>{g.title}</h3>
                  {rich ? (
                    <div className="grid3">{g.items.map((it) => <ItemCard key={it.id} it={it} currency={currency} />)}</div>
                  ) : (
                    <div className="item-tiles">{g.items.map((it) => <ItemTile key={it.id} it={it} currency={currency} />)}</div>
                  )}
                </section>
              );
            })}
            <Pager page={page} perPage={PER_PAGE} total={items.data!.total} onPage={setPage} />
            {first && <Provenance p={first} />}
          </>
        )}
      </>}
    </>
  );
}
