'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ListChecks, Search } from 'lucide-react';
import ItemPicture, { PictureCredit } from '@/components/ItemPicture';
import { Empty, ErrorState, GameBadge, Note, PageHeader, Pager, Panel, Provenance, SampleBadge, Skeleton, SupportPill } from '@/components/ui';
import type { Item } from '@/lib/api';
import { useCharacters, useGame, useGames, useGuides, useItemCategories, useItems, usePatches } from '@/lib/queries';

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

function ItemCard({ it, game, currency }: { it: Item; game: string; currency?: string }) {
  const cost = costText(it, currency);
  return (
    <Panel title={<><ItemPicture game={game} externalId={it.external_id} />{it.name}</>} className="item-card">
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

function ItemTile({ it, game, currency }: { it: Item; game: string; currency?: string }) {
  const cost = costText(it, currency);
  return (
    <div className="item-tile">
      <ItemPicture game={game} externalId={it.external_id} />
      <b>{it.name}</b>
      {cost && <small>{cost}</small>}
    </div>
  );
}

const CHARACTERS = 'Characters';
const INFO = 'Patches & guides';

// The game's patch list and guides (moved here from the old game page).
function InfoView({ game }: { game: string }) {
  const guides = useGuides(game);
  const patches = usePatches(game);
  return (
    <div className="grid2">
      <Panel title="Guides" icon={<BookOpen className="i" />} action={<Link className="link" href={`/guides?game=${game}`}>All guides <ArrowRight className="i" /></Link>}>
        <div className="pad stack">
          {guides.isLoading ? <Skeleton /> : guides.error ? <ErrorState error={guides.error} /> : guides.data!.data.length === 0 ? <Empty title="No guides yet" /> :
            guides.data!.data.slice(0, 4).map((gd) => (
              <div key={gd.id}><b>{gd.title}</b> {gd.verification_status === 'sample' && <SampleBadge />}<p className="muted">{gd.summary}</p></div>
            ))}
        </div>
      </Panel>
      <Panel title="Patches" icon={<ListChecks className="i" />}>
        <div className="pad">
          {patches.isLoading ? <Skeleton /> : patches.error ? <ErrorState error={patches.error} /> : patches.data!.data.length === 0 ? <Empty title="No patches collected yet" /> : (
            <table className="table">
              <thead><tr><th>Version</th><th>Changes</th><th>Source</th></tr></thead>
              <tbody>{patches.data!.data.map((pt) => (
                <tr key={pt.version}><td>{pt.version} {pt.is_current && <span className="badge current">Current</span>}</td><td>{pt.changes}</td>
                  <td>{pt.verification_status === 'sample' ? <SampleBadge /> : pt.provider}</td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </Panel>
    </div>
  );
}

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
  const games = useGames();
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
  const showInfo = activeSection === INFO;
  const current = sections.find((s) => s.name === activeSection);
  const searching = q.trim() !== '' && !showChars && !showInfo;
  const tabs = [...sections.map((s) => ({ name: s.name, count: s.count as number | null })), ...(hasChars ? [{ name: CHARACTERS, count: null }] : []), { name: INFO, count: null }];

  // A search looks through every section; otherwise show the chosen section/category.
  const items = useItems(showChars || showInfo ? '' : id, {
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
      <PageHeader
        title={game.data ? <span style={{ display: 'flex', gap: 12, alignItems: 'center' }}><GameBadge slug={game.data.slug} name={game.data.name} size={44} />{game.data.name} items</span> : 'Item Explorer'}
        sub={game.data?.description ?? undefined}
      >
        {game.data && <SupportPill level={game.data.support_level} />}
        {game.data?.current_version && <span className="chip">Patch {game.data.current_version}</span>}
        {game.data?.version_status === 'sample' && <SampleBadge />}
        <Link className="btn-ghost" href="/items"><ArrowLeft className="i sm" /> All games</Link>
      </PageHeader>

      <div className="toolbar2 game-switch" aria-label="Game">
        {games.data?.data.filter((x) => x.capabilities.items).map((x) => (
          <Link key={x.id} href={`/games/${x.slug}/items`} className={`chip ${x.slug === slug ? 'active' : ''}`} aria-current={x.slug === slug ? 'page' : undefined}>
            <GameBadge slug={x.slug} name={x.name} size={20} /> {x.name}
          </Link>
        ))}
      </div>
      {game.data?.support_level === 'planned' && (
        <Note>Support for {game.data.name} is planned. Its item list is here now; builds and the optimizer come once a permitted data source is connected.</Note>
      )}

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

      {showInfo ? <InfoView game={id} /> : showChars ? <CharactersView game={id} /> : <>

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
                    <div className="grid3">{g.items.map((it) => <ItemCard key={it.id} it={it} game={slug} currency={currency} />)}</div>
                  ) : (
                    <div className="item-tiles">{g.items.map((it) => <ItemTile key={it.id} it={it} game={slug} currency={currency} />)}</div>
                  )}
                </section>
              );
            })}
            <Pager page={page} perPage={PER_PAGE} total={items.data!.total} onPage={setPage} />
            {first && <Provenance p={first} />}
            {game.data && <PictureCredit game={slug} name={game.data.name} />}
          </>
        )}
      </>}
    </>
  );
}
