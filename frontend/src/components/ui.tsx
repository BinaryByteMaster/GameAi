'use client';

import Link from 'next/link';
import { AlertTriangle, ChevronLeft, ChevronRight, FlaskConical, Inbox, Info, Loader2 } from 'lucide-react';
import { ApiError } from '@/lib/api';

export function Logo({ size = 52 }: { size?: number }) {
  // Kat's controller logo.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="brandmark" src="/img/brand/logo-mark.png" alt="" width={Math.round(size * 1.05)} height={size} />;
}

export function PageHeader({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  );
}

export function Panel({ title, icon, action, className = '', children }: {
  title?: React.ReactNode; icon?: React.ReactNode; action?: React.ReactNode; className?: string; children: React.ReactNode;
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || action) && (
        <div className="panel-h">
          <h2>{icon}{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Marks data that is a labeled fixture, not real collected data. */
export function SampleBadge({ title = 'Sample data: placeholder values, not collected from a live source yet.' }: { title?: string }) {
  return <span className="sample-badge" title={title}><FlaskConical className="i tiny" /> Sample data</span>;
}

export function SampleBanner({ children }: { children: React.ReactNode }) {
  return <div className="note sample"><FlaskConical className="i sm" /><span>{children}</span></div>;
}

export function Note({ children, tone = 'info' }: { children: React.ReactNode; tone?: 'info' | 'warn' }) {
  return (
    <div className={`note ${tone}`}>
      {tone === 'warn' ? <AlertTriangle className="i sm" /> : <Info className="i sm" />}
      <span>{children}</span>
    </div>
  );
}

export function Provenance({ p }: { p: { provider: string; patch: string | null; source_url: string | null; verification_status: string; collected_at?: string } }) {
  return (
    <small className="prov">
      {p.verification_status === 'sample' ? <SampleBadge /> : <span className={`vs ${p.verification_status}`}>{p.verification_status}</span>}
      <span>Source: {p.source_url ? <a href={p.source_url} target="_blank" rel="noreferrer noopener">{p.provider}</a> : p.provider}</span>
      {p.patch && <span>Patch {p.patch}</span>}
      {p.collected_at && <span>Collected {new Date(p.collected_at).toLocaleDateString()}</span>}
    </small>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return <div className="state" role="status"><Loader2 className="i spin" /> {label}</div>;
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="skel-list" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => <div className="skel" key={i} />)}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="empty">
      <Inbox className="i" />
      <b>{title}</b>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const msg = error instanceof ApiError ? error.message : 'Something went wrong.';
  const rid = error instanceof ApiError ? error.requestId : undefined;
  return (
    <div className="err-card" role="alert">
      <AlertTriangle className="i" />
      <div>
        <b>Couldn&apos;t load this</b>
        <p>{msg}{rid && <small> (request {rid})</small>}</p>
      </div>
      {retry && <button className="btn-ghost" onClick={retry}>Try again</button>}
    </div>
  );
}

export function SignInPrompt({ what }: { what: string }) {
  return (
    <Empty title="Sign in required" action={<Link className="btn-primary" href="/login">Sign in</Link>}>
      Sign in to {what}.
    </Empty>
  );
}

export function Pager({ page, perPage, total, onPage }: { page: number; perPage: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pages">
      <button className="pg" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="i sm" /></button>
      <span className="muted">Page {page} of {pages}</span>
      <button className="pg" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="i sm" /></button>
    </nav>
  );
}

const HUES: Record<string, number> = { 'league-of-legends': 268, minecraft: 120, valorant: 352, 'dota-2': 8, 'counter-strike-2': 38, 'delta-force': 150, 'call-of-duty': 90 };
const PREVIEW: Record<string, string> = {
  'league-of-legends': 'lol', minecraft: 'minecraft', valorant: 'valorant', 'dota-2': 'dota2', 'counter-strike-2': 'cs2', 'delta-force': 'deltaforce', 'call-of-duty': 'cod',
};

export function GameBadge({ slug, name, size = 32 }: { slug: string; name: string; size?: number }) {
  const h = HUES[slug] ?? 220;
  return (
    <span className="gbadge" style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${h} 80% 55%), hsl(${h} 70% 30%))`, fontSize: size * 0.45 }} aria-hidden="true">
      {name[0]}
    </span>
  );
}

/** Game art: banner from public/img/preview (sources in tools/preview-art/SOURCES.md), else a gradient. */
export function GameArt({ slug }: { slug: string }) {
  const h = HUES[slug] ?? 220;
  const p = PREVIEW[slug];
  return (
    <div className="gart" style={{ backgroundImage: `${p ? `url(/img/preview/${p}.jpg), ` : ''}radial-gradient(circle at 30% 20%, hsl(${h} 80% 45%), hsl(${h} 60% 12%) 70%)` }} />
  );
}

export function SupportPill({ level }: { level: string }) {
  const label = level === 'full' ? 'Fully supported' : level === 'partial' ? 'Partly supported' : 'Planned';
  return <span className={`support ${level}`}>{label}</span>;
}
