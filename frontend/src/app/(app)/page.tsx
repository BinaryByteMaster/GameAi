'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, BarChart3, ChevronRight, Compass, Flame, Gamepad2, Layers, MessageSquare, Send, Sparkles, Trophy, Wand2 } from 'lucide-react';
import { Empty, ErrorState, GameArt, GameBadge, Panel, SampleBadge, Skeleton, SupportPill } from '@/components/ui';
import BuildCard from '@/components/BuildCard';
import { useAuth } from '@/lib/auth';
import { useGames, useMyBuilds, usePatches, usePublicBuilds } from '@/lib/queries';

export default function Home() {
  const router = useRouter();
  const { signedIn } = useAuth();
  const games = useGames();
  const trending = usePublicBuilds();
  const mine = useMyBuilds(signedIn);
  const patches = usePatches('league-of-legends');

  return (
    <>
      <section className="home-hero hero2">
        <div className="txt">
          <h1>Welcome to<br /><big>GameAkashic <span className="ai">AI</span></big></h1>
          <p>Your all-in-one AI gaming companion.<br />Discover, analyze, optimize and master<br />your favorite games.</p>
          <div className="hero-cta">
            <Link className="btn-primary" href="/assistant"><Sparkles className="i" /> Ask Game AI</Link>
            <Link className="btn-ghost" href="/items"><Gamepad2 className="i" /> Explore Games</Link>
          </div>
        </div>
        <nav className="feature-cards" aria-label="Features">
          <Link href="/games"><Gamepad2 className="i" /><b>Game Hub</b><small>Share your builds and setups, and see what others made.</small><ChevronRight className="i go" /></Link>
          <Link href="/my-builds"><Layers className="i" /><b>Build Lab</b><small>Create, compare, and share your builds.</small><ChevronRight className="i go" /></Link>
          <Link href="/analytics"><BarChart3 className="i" /><b>Game Insights</b><small>Analyze items, patches, and meta changes.</small><ChevronRight className="i go" /></Link>
          <Link href="/optimizer"><Trophy className="i" /><b>Build Optimizer</b><small>Find the best legal build for your goal.</small><ChevronRight className="i go" /></Link>
        </nav>
      </section>

      <div className="grid2">
        <Panel title={<>Ask GameAkashic <span className="ai">AI</span></>} icon={<MessageSquare className="i" />}>
          <form
            className="pad"
            onSubmit={(e) => {
              e.preventDefault();
              const q = new FormData(e.currentTarget).get('q')?.toString().trim();
              router.push(q ? `/assistant?q=${encodeURIComponent(q)}` : '/assistant');
            }}
          >
            <p className="muted" style={{ marginBottom: 10 }}>Get build advice, item explanations or patch questions answered with sources.</p>
            <div className="prompt-mini" style={{ gridColumn: 'auto' }}>
              <MessageSquare className="i sm" />
              <input name="q" placeholder="e.g. What does Infinity Edge build from?" aria-label="Ask a question" />
              <button className="send" aria-label="Ask"><Send className="i sm" /></button>
            </div>
          </form>
        </Panel>

        <Panel title="Games" icon={<Gamepad2 className="i" />} action={<Link className="link" href="/items">View all <ArrowRight className="i" /></Link>}>
          <div className="pad">
            {games.isLoading ? <Skeleton rows={2} /> : games.error ? <ErrorState error={games.error} retry={games.refetch} /> : (
              <div className="featured-row">
                {games.data!.data.slice(0, 6).map((g) => (
                  <Link key={g.id} className="gtile" href={`/games/${g.slug}`}>
                    <GameArt slug={g.slug} />
                    <span className="lab"><GameBadge slug={g.slug} name={g.name} size={24} /><span>{g.name}</span></span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Panel>
      </div>

      <div className="grid3" style={{ marginTop: 18 }}>
        <Panel title="Trending Builds" icon={<Flame className="i" />} action={<Link className="link" href="/builds">Explore <ArrowRight className="i" /></Link>}>
          <div className="pad stack">
            {trending.isLoading ? <Skeleton /> : trending.error ? <ErrorState error={trending.error} retry={trending.refetch} /> :
              trending.data!.data.length === 0 ? (
                <Empty title="No public builds yet">Publish one from Build Lab and it shows up here.</Empty>
              ) : trending.data!.data.slice(0, 3).map((b) => <BuildCard key={b.id} b={b} />)}
          </div>
        </Panel>

        <Panel title="My Saved Builds" icon={<Layers className="i" />} action={<Link className="link" href="/my-builds">Build Lab <ArrowRight className="i" /></Link>}>
          <div className="pad stack">
            {!signedIn ? (
              <Empty title="Sign in to save builds" action={<Link className="btn-ghost" href="/login">Sign in</Link>} />
            ) : mine.isLoading ? <Skeleton /> : mine.error ? <ErrorState error={mine.error} retry={mine.refetch} /> :
              mine.data!.data.length === 0 ? (
                <Empty title="No builds yet" action={<Link className="btn-ghost" href="/my-builds">Create a build</Link>} />
              ) : mine.data!.data.slice(0, 3).map((b) => <BuildCard key={b.id} b={b} />)}
          </div>
        </Panel>

        <Panel title="Patch Updates" icon={<Compass className="i" />}>
          <div className="pad stack">
            {patches.isLoading ? <Skeleton rows={2} /> : patches.error ? <ErrorState error={patches.error} retry={patches.refetch} /> :
              patches.data!.data.length === 0 ? <Empty title="No patches collected yet" /> : patches.data!.data.slice(0, 4).map((p) => (
                <div key={p.version} className="patch" style={{ margin: 0 }}>
                  <GameBadge slug="league-of-legends" name="League" size={36} />
                  <div><b>League of Legends {p.version}</b><small>{p.changes} recorded changes · {p.provider}</small></div>
                  <div className="r">{p.verification_status === 'sample' ? <SampleBadge /> : p.is_current && <span className="badge current">Current</span>}</div>
                </div>
              ))}
            <Link className="link2" href="/optimizer"><Wand2 className="i sm" /> Try the Build Optimizer</Link>
          </div>
        </Panel>
      </div>
      {games.data && (
        <p className="muted" style={{ marginTop: 14, fontSize: 12.5 }}>
          Support: {games.data.data.map((g) => <span key={g.id} style={{ marginRight: 10 }}>{g.name} <SupportPill level={g.support_level} /></span>)}
        </p>
      )}
    </>
  );
}
