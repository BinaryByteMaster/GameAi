'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowRight, BookOpen, Boxes, Layers, ListChecks, Users } from 'lucide-react';
import BuildCard from '@/components/BuildCard';
import { Empty, ErrorState, GameBadge, Note, PageHeader, Panel, Provenance, SampleBadge, Skeleton, SupportPill } from '@/components/ui';
import { useCharacters, useGame, useGuides, useItems, usePatches, usePublicBuilds } from '@/lib/queries';

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  const game = useGame(id);
  const caps = game.data?.capabilities || {};
  const items = useItems(caps.items ? id : '', { perPage: 6 });
  const chars = useCharacters(caps.characters ? id : '');
  const guides = useGuides(id);
  const builds = usePublicBuilds(id);
  const patches = usePatches(id);

  if (game.isLoading) return <Skeleton rows={5} />;
  if (game.error) return <ErrorState error={game.error} retry={game.refetch} />;
  const g = game.data!;

  return (
    <>
      <PageHeader
        title={<span style={{ display: 'flex', gap: 12, alignItems: 'center' }}><GameBadge slug={g.slug} name={g.name} size={44} />{g.name}</span>}
        sub={g.description}
      >
        <SupportPill level={g.support_level} />
        {g.current_version && <span className="chip">Patch {g.current_version}</span>}
        {g.version_status === 'sample' && <SampleBadge />}
      </PageHeader>
      {g.support_level === 'planned' && (
        <Note>Support for {g.name} is planned. {caps.items ? 'Item reference data is available now; builds' : 'Game data, builds'} and the optimizer appear here once a permitted data source is connected.</Note>
      )}

      <div className="grid2">
        <Panel title="Items" icon={<Boxes className="i" />} action={caps.items && <Link className="link" href={`/games/${id}/items`}>All items <ArrowRight className="i" /></Link>}>
          <div className="pad">
            {!caps.items ? <Empty title="No item data yet" /> : items.isLoading ? <Skeleton /> : items.error ? <ErrorState error={items.error} /> : (
              <table className="table">
                <thead><tr><th>Item</th><th>Cost</th><th>Category</th></tr></thead>
                <tbody>{items.data!.data.map((it) => <tr key={it.id}><td>{it.name}</td><td>{it.cost ?? '—'}</td><td>{it.category ?? it.tags.join(', ')}</td></tr>)}</tbody>
              </table>
            )}
            {items.data?.data[0] && <Provenance p={items.data.data[0]} />}
          </div>
        </Panel>

        <Panel title="Characters" icon={<Users className="i" />} action={caps.characters && <Link className="link" href={`/games/${id}/characters`}>All characters <ArrowRight className="i" /></Link>}>
          <div className="pad">
            {!caps.characters ? <Empty title="No character data yet" /> : chars.isLoading ? <Skeleton /> : chars.error ? <ErrorState error={chars.error} /> : (
              <div className="kv">{chars.data!.data.map((c) => <span key={c.id}>{c.name}{c.roles.length ? ` · ${c.roles.join('/')}` : ''}</span>)}</div>
            )}
            {chars.data?.data[0] && <Provenance p={chars.data.data[0]} />}
          </div>
        </Panel>

        <Panel title="Guides" icon={<BookOpen className="i" />} action={<Link className="link" href={`/guides?game=${id}`}>All guides <ArrowRight className="i" /></Link>}>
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
                <tbody>{patches.data!.data.map((p) => (
                  <tr key={p.version}><td>{p.version} {p.is_current && <span className="badge current">Current</span>}</td><td>{p.changes}</td>
                    <td>{p.verification_status === 'sample' ? <SampleBadge /> : p.provider}</td></tr>
                ))}</tbody>
              </table>
            )}
          </div>
        </Panel>
      </div>

      <Panel className="mt" title="Public builds" icon={<Layers className="i" />} action={<Link className="link" href={`/builds?game=${id}`}>Explore <ArrowRight className="i" /></Link>}>
        <div className="pad grid3">
          {builds.isLoading ? <Skeleton /> : builds.error ? <ErrorState error={builds.error} /> : builds.data!.data.length === 0 ?
            <Empty title="No public builds for this game yet" /> : builds.data!.data.slice(0, 6).map((b) => <BuildCard key={b.id} b={b} />)}
        </div>
      </Panel>
    </>
  );
}
