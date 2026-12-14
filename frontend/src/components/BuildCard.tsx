'use client';

import Link from 'next/link';
import { AlertTriangle, Globe, Lock, PlayCircle } from 'lucide-react';
import { isVideo, mediaUrl, type Build } from '@/lib/api';
import BuildItems from './BuildItems';
import { PROVIDER_NAMES } from './BuildVideo';

export default function BuildCard({ b, children }: { b: Build; children?: React.ReactNode }) {
  const cover = b.photos?.find((p) => !isVideo(p));
  const uploaded = b.photos?.some(isVideo);
  return (
    <article className="bcard">
      {cover && (
        <Link className="bcard-cover" href={`/builds/${b.id}`} tabIndex={-1} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mediaUrl(cover.url)} alt="" loading="lazy" />
        </Link>
      )}
      <h3>
        <Link href={`/builds/${b.id}`}>{b.title}</Link>
        {b.visibility === 'public' ? <Globe className="i tiny" aria-label="Public" /> : <Lock className="i tiny" aria-label="Private" />}
        {b.video ? <span className="vid-badge" title={`Has a how-to video on ${PROVIDER_NAMES[b.video.provider]}`}><PlayCircle className="i tiny" /> Video</span>
          : uploaded && <span className="vid-badge" title="Has an uploaded video"><PlayCircle className="i tiny" /> Video</span>}
        {b.is_stale && <span className="stale" title="This build was saved on an older patch"><AlertTriangle className="i tiny" /> Older patch</span>}
      </h3>
      <div className="meta">
        <span>{b.game.name}</span>
        {b.character && <span>{b.character}</span>}
        <span>v{b.version}</span>
        {b.patch && <span>Patch {b.patch}</span>}
        {!b.is_owner && <span>by {b.owner.display_name}</span>}
      </div>
      <BuildItems b={b} compact />
      {children && <div className="acts">{children}</div>}
    </article>
  );
}
