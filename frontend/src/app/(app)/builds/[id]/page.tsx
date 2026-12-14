'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertTriangle, Copy, Link2, Pencil, Share2 } from 'lucide-react';
import BuildItems, { useTemplate } from '@/components/BuildItems';
import BuildPhotos from '@/components/BuildPhotos';
import BuildVideo from '@/components/BuildVideo';
import SaveButton from '@/components/SaveButton';
import { ErrorState, Note, PageHeader, Panel, Skeleton } from '@/components/ui';
import { api, isVideo, type Build } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useBuild } from '@/lib/queries';

export default function BuildPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { signedIn } = useAuth();
  const build = useBuild(id);
  const [copied, setCopied] = useState(false);
  const t = useTemplate(build.data?.game.slug || '');
  const dup = useMutation({
    mutationFn: () => api<Build>(`/builds/${id}/duplicate`, { method: 'POST' }),
    onSuccess: (b) => router.push(`/builds/${b.id}`),
  });

  if (build.isLoading) return <Skeleton rows={5} />;
  if (build.error) return <ErrorState error={build.error} retry={build.refetch} />;
  const b = build.data!;

  return (
    <>
      <PageHeader title={b.title} sub={`${b.game.name}${b.character ? ` · ${b.character}` : ''} · by ${b.owner.display_name}`}>
        {b.visibility === 'public' && (
          <button className="btn-ghost" onClick={async () => { await navigator.clipboard.writeText(location.href); setCopied(true); }}>
            <Link2 className="i sm" /> {copied ? 'Link copied' : 'Share link'}
          </button>
        )}
        {b.is_owner && <Link className="btn-ghost" href={`/my-builds?edit=${b.id}`}><Pencil className="i sm" /> Edit</Link>}
        {b.is_owner && <Link className="btn-ghost" href={`/games?share=1&build=${b.id}`}><Share2 className="i sm" /> Share as post</Link>}
        {signedIn && !b.is_owner && <SaveButton b={b} />}
        {signedIn && <button className="btn-primary" disabled={dup.isPending} onClick={() => dup.mutate()}><Copy className="i sm" /> Duplicate</button>}
      </PageHeader>
      {b.is_stale && <Note tone="warn"><AlertTriangle className="i tiny" /> Saved on patch {b.patch}, which is no longer current. Item data may have changed.</Note>}
      {dup.error && <ErrorState error={dup.error} />}
      {b.photos.length > 0 && (
        <Panel title={b.photos.every(isVideo) ? 'Video' : b.photos.some(isVideo) ? 'Photos and video' : 'Photos'} className="photos-panel">
          <div className="pad"><BuildPhotos photos={b.photos} title={b.title} /></div>
        </Panel>
      )}
      {b.video && (
        <Panel title="How-to video" className="video-panel">
          <div className="pad" style={{ maxWidth: 860 }}><BuildVideo v={b.video} title={b.title} /></div>
        </Panel>
      )}
      <div className="grid2" style={b.video || b.photos.length ? { marginTop: 18 } : undefined}>
        <Panel title={t ? `${t.kind}` : 'Items'}>
          <div className="pad"><BuildItems b={b} /></div>
        </Panel>
        <Panel title="Details">
          <div className="pad">
            <table className="table"><tbody>
              <tr><td>Version</td><td>v{b.version}</td></tr>
              <tr><td>Patch</td><td>{b.patch || 'unknown'}</td></tr>
              <tr><td>Visibility</td><td>{b.visibility}</td></tr>
              <tr><td>Author</td><td>{b.owner.display_name}</td></tr>
              <tr><td>Updated</td><td>{new Date(b.updated_at).toLocaleString()}</td></tr>
              {b.forked_from && <tr><td>Copied from</td><td><Link className="link2" href={`/builds/${b.forked_from}`}>original build</Link></td></tr>}
            </tbody></table>
            {b.description && <p style={{ marginTop: 12 }}>{b.description}</p>}
          </div>
        </Panel>
        <Panel title="Assumptions">
          <div className="pad">
            {Object.keys(b.assumptions || {}).length === 0 ? <p className="muted">None recorded.</p> :
              <div className="kv">{Object.entries(b.assumptions).map(([k, v]) => <span key={k}>{k.replace(/_/g, ' ')}: {String(v)}</span>)}</div>}
          </div>
        </Panel>
        <Panel title="Results">
          <div className="pad"><p className="muted">No optimizer or simulator results yet. Those arrive in phase P5, labeled as estimated, calculated or game-tested.</p></div>
        </Panel>
      </div>
    </>
  );
}
