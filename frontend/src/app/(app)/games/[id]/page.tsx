'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowRight, BookOpen, Boxes, Layers, ListChecks } from 'lucide-react';
import BuildCard from '@/components/BuildCard';
import { Empty, ErrorState, GameBadge, Note, PageHeader, Panel, SampleBadge, Skeleton, SupportPill } from '@/components/ui';
import { useGame, useGuides, usePatches, usePublicBuilds } from '@/lib/queries';

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  const game = useGame(id);
  const caps = game.data?.capabilities || {};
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
        {(caps.items || caps.characters) && (
          <Link className="btn-primary" href={`/games/${id}/items`}><Boxes className="i sm" /> {caps.characters ? 'Items & characters' : 'Item Explorer'}</Link>
        )}
      </PageHeader>
      {g.support_level === 'planned' && (
        <Note>Support for {g.name} is planned. {caps.items ? 'Item reference data is available now; builds' : 'Game data, builds'} and the optimizer appear here once a permitted data source is connected.</Note>
      )}

      <div className="grid2">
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
