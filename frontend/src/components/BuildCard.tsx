'use client';

import Link from 'next/link';
import { AlertTriangle, Globe, Lock } from 'lucide-react';
import type { Build } from '@/lib/api';
import BuildItems from './BuildItems';

export default function BuildCard({ b, children }: { b: Build; children?: React.ReactNode }) {
  return (
    <article className="bcard">
      <h3>
        <Link href={`/builds/${b.id}`}>{b.title}</Link>
        {b.visibility === 'public' ? <Globe className="i tiny" aria-label="Public" /> : <Lock className="i tiny" aria-label="Private" />}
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
