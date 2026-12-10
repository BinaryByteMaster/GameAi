'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Boxes, FileText, Plus, Search } from 'lucide-react';
import BuildCard from '@/components/BuildCard';
import SaveButton from '@/components/SaveButton';
import { Empty, ErrorState, GameBadge, PageHeader, Pager, SignInPrompt, Skeleton } from '@/components/ui';
import { api, POST_KINDS, type Game, type Post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useGames, useMyPosts, usePosts, usePublicBuilds } from '@/lib/queries';
import PostCard from './PostCard';
import PostComposer from './PostComposer';

type Composer = { post?: Post; game?: string; build?: string } | null;

/**
 * The Game Hub community page, for all games or one (`game`). Feed of posts (and the
 * builds players published), "Share Post" to write one, "My Posts" to manage your own.
 * ?view=mine opens My Posts; ?share=1[&build=<id>][&game=<slug>] opens the composer.
 */
export default function GameHub({ game }: { game?: Game }) {
  const { signedIn, ready } = useAuth();
  const router = useRouter();
  const path = usePathname() || '/games';
  const params = useSearchParams();
  const qc = useQueryClient();
  const mine = params.get('view') === 'mine';
  const [tab, setTab] = useState<'posts' | 'builds'>('posts');
  const [chosenGame, setChosenGame] = useState('');
  const gameSlug = game?.slug || chosenGame;
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [composer, setComposer] = useState<Composer>(null);
  const [confirm, setConfirm] = useState<Post | null>(null);
  const games = useGames();
  const feed = usePosts({ game: gameSlug, kind, q, page });
  const myPosts = useMyPosts(signedIn && mine, { kind, q, page });
  const builds = usePublicBuilds(tab === 'builds' && !mine ? gameSlug : '__none__', q, page);
  const del = useMutation({
    mutationFn: (id: string) => api(`/posts/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['posts'] }),
  });

  // Links from elsewhere (e.g. "Share as post" in Explore Builds) open the composer once.
  const shareKey = params.get('share') ? `${params.get('build') || ''}|${params.get('game') || ''}` : null;
  const [handled, setHandled] = useState<string | null>(null);
  if (shareKey && signedIn && handled !== shareKey) {
    setHandled(shareKey);
    setComposer({ build: params.get('build') || undefined, game: params.get('game') || game?.slug || undefined });
  }

  const reset = () => { setPage(1); };
  const setView = (v: 'feed' | 'mine') => { reset(); router.replace(v === 'mine' ? `${path}?view=mine` : path, { scroll: false }); };
  const share = () => {
    if (!signedIn) { router.push(`/login?returnTo=${encodeURIComponent(path)}`); return; }
    setComposer({ game: gameSlug || undefined });
  };
  const closeComposer = () => {
    setComposer(null);
    if (params.get('share')) router.replace(mine ? `${path}?view=mine` : path, { scroll: false });
  };

  const list = mine ? myPosts : feed;
  const title = game ? <span style={{ display: 'flex', gap: 12, alignItems: 'center' }}><GameBadge slug={game.slug} name={game.name} size={44} />{game.name}</span> : 'Game Hub';

  return (
    <>
      <PageHeader
        title={mine ? 'My Posts' : title}
        sub={mine ? 'Everything you have published on the Game Hub. Edit or delete your posts here.'
          : game ? `Builds, tips, strategies and questions from ${game.name} players.`
            : 'The community page: builds, tips, strategies and questions from players. Share your own.'}
      >
        {game && !mine && <Link className="btn-ghost" href="/games"><ArrowLeft className="i sm" /> All games</Link>}
        {game?.capabilities.items && !mine && <Link className="btn-ghost" href={`/games/${game.slug}/items`}><Boxes className="i sm" /> Items</Link>}
        <button className="btn-primary" onClick={share}><Plus className="i sm" /> Share Post</button>
        <button className={mine ? 'btn-primary' : 'btn-ghost'} aria-pressed={mine} onClick={() => setView(mine ? 'feed' : 'mine')}>
          {mine ? <><ArrowLeft className="i sm" /> Back to feed</> : <><FileText className="i sm" /> My Posts</>}
        </button>
      </PageHeader>

      {!mine && !game && (
        <div className="toolbar2" aria-label="Games">
          <button className={`chip ${chosenGame === '' ? 'active' : ''}`} aria-pressed={chosenGame === ''} onClick={() => { setChosenGame(''); reset(); }}>All games</button>
          {games.data?.data.map((g) => (
            <button key={g.id} className={`chip ${chosenGame === g.slug ? 'active' : ''}`} aria-pressed={chosenGame === g.slug} onClick={() => { setChosenGame(g.slug); reset(); }}>
              <GameBadge slug={g.slug} name={g.name} size={20} /> {g.name}
            </button>
          ))}
        </div>
      )}

      {!mine && (
        <div className="hub-tabs" role="tablist" aria-label="Show">
          <button role="tab" aria-selected={tab === 'posts'} className={tab === 'posts' ? 'on' : ''} onClick={() => { setTab('posts'); reset(); }}>Community posts</button>
          <button role="tab" aria-selected={tab === 'builds'} className={tab === 'builds' ? 'on' : ''} onClick={() => { setTab('builds'); reset(); }}>Published builds</button>
        </div>
      )}

      <div className="toolbar2">
        <label className="field" style={{ flex: 1, maxWidth: 380 }}>
          <Search className="i sm" />
          <input value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder={tab === 'builds' && !mine ? 'Search builds' : 'Search posts'} aria-label="Search" />
        </label>
        {(mine || tab === 'posts') && (
          <select className="input" style={{ width: 170 }} value={kind} onChange={(e) => { setKind(e.target.value); reset(); }} aria-label="Post type">
            <option value="">All post types</option>
            {POST_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
          </select>
        )}
        {!mine && !game && chosenGame && <Link className="link" href={`/games/${chosenGame}`}>Open this game&apos;s hub</Link>}
      </div>

      {del.error && <ErrorState error={del.error} />}

      {mine && ready && !signedIn ? <SignInPrompt what="see and manage your posts" />
        : !mine && tab === 'builds' ? (
          builds.isLoading ? <Skeleton rows={4} /> : builds.error ? <ErrorState error={builds.error} retry={builds.refetch} /> :
            builds.data!.data.length === 0 ? <Empty title="No published builds yet">Builds that players publish from Build Lab show up here.</Empty> : (
              <>
                <div className="grid3">
                  {builds.data!.data.map((b) => (
                    <BuildCard key={b.id} b={b}>{signedIn && !b.is_owner && <SaveButton b={b} small />}</BuildCard>
                  ))}
                </div>
                <Pager page={page} perPage={12} total={builds.data!.total} onPage={setPage} />
              </>
            )
        ) : list.isLoading || (mine && !ready) ? <Skeleton rows={4} /> : list.error ? <ErrorState error={list.error} retry={list.refetch} /> :
          list.data!.data.length === 0 ? (
            <Empty
              title={mine ? (q || kind ? 'No posts match' : 'You have not posted yet') : 'Nothing posted yet'}
              action={<button className="btn-primary" onClick={share}><Plus className="i sm" /> {mine ? 'Share your first post' : 'Share the first one'}</button>}
            >
              {mine ? 'Share a build, a tip, a strategy or a question with other players.' : 'Posts from players show up here, newest first.'}
            </Empty>
          ) : (
            <>
              <div className="pfeed">
                {list.data!.data.map((p) => (
                  <PostCard key={p.id} post={p}
                    onEdit={p.is_owner ? () => setComposer({ post: p }) : undefined}
                    onDelete={p.is_owner ? () => setConfirm(p) : undefined} />
                ))}
              </div>
              <Pager page={page} perPage={10} total={list.data!.total} onPage={setPage} />
            </>
          )}

      {composer && (
        <PostComposer
          key={composer.post?.id || 'new'}
          initial={composer.post}
          preset={{ game: composer.game, build: composer.build }}
          onClose={closeComposer}
          onSaved={(p) => { if (!composer.post && !mine) { setTab('posts'); setKind(''); setQ(''); setPage(1); if (!game && p.game && chosenGame && chosenGame !== p.game.slug) setChosenGame(''); } }}
        />
      )}

      {confirm && (
        <div className="cx-modal-wrap" role="presentation" onMouseDown={() => setConfirm(null)}>
          <div className="cx-modal" role="alertdialog" aria-modal="true" aria-labelledby="pdel-t" aria-describedby="pdel-d" onMouseDown={(e) => e.stopPropagation()}>
            <h3 id="pdel-t">Delete this post?</h3>
            <p id="pdel-d">&ldquo;{confirm.title}&rdquo; and its comments, likes and images will be deleted. An attached build stays in your Build Lab. This can&rsquo;t be undone.</p>
            <div className="cx-modal-acts">
              <button className="cx-btn" autoFocus onClick={() => setConfirm(null)}>Cancel</button>
              <button className="cx-btn danger" onClick={() => { const id = confirm.id; setConfirm(null); del.mutate(id); }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
