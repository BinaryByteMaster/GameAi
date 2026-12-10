'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUp, Gamepad2, Layers, Menu, PanelLeft, Paperclip, RefreshCw, Sparkles, Square, Swords, TrendingUp } from 'lucide-react';
import ChatSidebar from '@/components/chat/ChatSidebar';
import Markdown from '@/components/chat/Markdown';
import NotificationBell from '@/components/NotificationBell';
import { Logo } from '@/components/ui';
import { ApiError, api, streamChat, type ChatMessage, type ChatSession, type Citation, type List } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useGames, usePatches } from '@/lib/queries';

type Msg = { role: 'user' | 'assistant'; content: string; citations?: Citation[]; mock?: boolean; failed?: boolean };

const SUGGESTIONS = [
  { Icon: Swords, title: 'Optimize my build', sub: 'Get the best build for my champion.', prompt: 'Optimize my build for ' },
  { Icon: Layers, title: 'Analyze an item', sub: "Understand an item's stats, effects and value.", prompt: 'Analyze the item ' },
  { Icon: RefreshCw, title: 'Explore patch changes', sub: 'See what changed in the latest patch and how it affects the meta.', prompt: 'What changed in the latest patch, and how does it affect the meta?' },
  { Icon: TrendingUp, title: 'Improve my gameplay', sub: 'Get personalized tips to play better and climb.', prompt: 'Give me tips to improve my ' },
];

const patchLabel = (v: string) => (v.endsWith('-sample') ? `Patch ${v.replace(/-sample$/, '')} (sample data)` : `Patch ${v}`);

function Assistant() {
  const params = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const { signedIn, ready } = useAuth();
  const games = useGames();

  const [session, setSession] = useState<string | null>(params.get('c'));
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState(params.get('q') || '');
  const [game, setGame] = useState('league-of-legends');
  const [patch, setPatch] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const patches = usePatches(game);
  const sessions = useQuery({
    queryKey: ['sessions', showAll],
    queryFn: () => api<List<ChatSession>>(`/chat/sessions?per_page=${showAll ? 100 : 30}`),
    enabled: signedIn,
  });

  // Patch follows the game: current version unless this chat already picked one.
  const patchList = patches.data?.data || [];
  const effectivePatch = patch && patchList.some((p) => p.version === patch) ? patch : patchList.find((p) => p.is_current)?.version || '';

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read a browser-only preference after hydration
    setCollapsed(localStorage.getItem('gak.chatSidebar') === 'hidden');
  }, []);

  // Ctrl/Cmd+K focuses the prompt (the global search asks the AI too).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); box.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  // Grow the prompt with its content, up to a limit.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [input]);

  const setUrl = useCallback((id: string | null) => {
    router.replace(id ? `/assistant?c=${id}` : '/assistant', { scroll: false });
  }, [router]);

  const open = useCallback(async (id: string, meta?: ChatSession) => {
    abort.current?.abort();
    setSession(id);
    setUrl(id);
    setDrawer(false);
    setError(null);
    setLoadingChat(true);
    try {
      const r = await api<{ data: ChatMessage[] }>(`/chat/sessions/${id}/messages`);
      setMsgs(r.data.map((m) => ({ role: m.role, content: m.content, citations: m.citations, mock: m.is_mock })));
      const s = meta || sessions.data?.data.find((x) => x.id === id);
      if (s) { setGame(s.game || ''); setPatch(s.patch || ''); }
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) { setSession(null); setUrl(null); setMsgs([]); setError('That chat no longer exists.'); }
      else setError('Couldn’t load this chat. Try again.');
    } finally {
      setLoadingChat(false);
    }
  }, [sessions.data, setUrl]);

  // Restore the chat named in the URL once, after sign-in is known.
  const restored = useRef(false);
  useEffect(() => {
    if (!signedIn || restored.current) return;
    restored.current = true;
    const c = params.get('c');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore persisted selection from the URL
    if (c) open(c);
  }, [signedIn, params, open]);

  const newChat = () => {
    abort.current?.abort();
    setSession(null); setUrl(null); setMsgs([]); setError(null); setInput(''); setDrawer(false);
    setTimeout(() => box.current?.focus(), 0);
  };

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setError(null);
    setBusy(true);
    setMsgs((m) => [...m, { role: 'user', content: text }, { role: 'assistant', content: '' }]);
    const ctl = new AbortController();
    abort.current = ctl;
    const patchLast = (f: (m: Msg) => Msg) => setMsgs((all) => [...all.slice(0, -1), f(all[all.length - 1])]);
    try {
      await streamChat({ message: text, game: game || undefined, patch: game && effectivePatch ? effectivePatch : undefined, session_id: session || undefined }, {
        meta: (m) => { if (!session) { setSession(m.session_id); setUrl(m.session_id); } patchLast((x) => ({ ...x, mock: m.mock })); },
        delta: (t) => patchLast((x) => ({ ...x, content: x.content + t })),
        done: (c) => patchLast((x) => ({ ...x, citations: c })),
      }, ctl.signal);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setError(e instanceof ApiError ? e.message : 'The answer was interrupted.');
        patchLast((x) => ({ ...x, failed: true }));
      }
    } finally {
      setBusy(false);
      abort.current = null;
      qc.invalidateQueries({ queryKey: ['sessions'] });
    }
  }

  const rename = async (id: string, title: string) => {
    try { await api<void>(`/chat/sessions/${id}`, { method: 'PATCH', json: { title } }); } catch { setError('Couldn’t rename that chat.'); }
    qc.invalidateQueries({ queryKey: ['sessions'] });
  };
  const remove = async (id: string) => {
    try {
      await api<void>(`/chat/sessions/${id}`, { method: 'DELETE' });
      if (id === session) newChat();
    } catch { setError('Couldn’t delete that chat.'); }
    qc.invalidateQueries({ queryKey: ['sessions'] });
  };
  const toggleCollapse = () => setCollapsed((v) => { localStorage.setItem('gak.chatSidebar', v ? 'shown' : 'hidden'); return !v; });

  const empty = msgs.length === 0 && !loadingChat;

  const composer = (
    <form className="cx-composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <label className="sr-only" htmlFor="cx-prompt">Message</label>
      <textarea id="cx-prompt" ref={box} rows={1} value={input} maxLength={4000} placeholder="Ask anything about your game…"
        disabled={!signedIn}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
      <div className="cx-tools">
        <button type="button" className="cx-tool sq" aria-label="Attach a file (not available yet)" title="Attachments aren’t supported yet"
          onClick={() => setNotice('Attachments aren’t supported yet. They arrive with a connected AI provider.')}><Paperclip aria-hidden="true" /></button>
        <label className="cx-select">
          <span className="sr-only">Game</span>
          <Gamepad2 aria-hidden="true" />
          <select value={game} onChange={(e) => { setGame(e.target.value); setPatch(''); }} aria-label="Game">
            <option value="">No game</option>
            {games.data?.data.map((g) => <option key={g.id} value={g.slug}>{g.name}{g.support_level === 'planned' ? ' (coming soon)' : ''}</option>)}
          </select>
        </label>
        <label className="cx-select">
          <span className="sr-only">Patch</span>
          <Layers aria-hidden="true" />
          <select value={effectivePatch} onChange={(e) => setPatch(e.target.value)} aria-label="Patch" disabled={!game || patchList.length === 0}>
            {!game ? <option value="">Any patch</option> : patchList.length === 0 ? <option value="">No patch data yet</option>
              : patchList.map((p) => <option key={p.version} value={p.version}>{patchLabel(p.version)}{p.is_current ? ' · current' : ''}</option>)}
          </select>
        </label>
        <span className="cx-grow" />
        {busy ? (
          <button type="button" className="cx-send stop" onClick={() => abort.current?.abort()} aria-label="Stop answer"><Square aria-hidden="true" /></button>
        ) : (
          <button className="cx-send" disabled={!input.trim() || !signedIn} aria-label="Send message"><ArrowUp aria-hidden="true" /></button>
        )}
      </div>
    </form>
  );

  return (
    <div className={`cx ${collapsed ? 'side-collapsed' : ''}`}>
      <ChatSidebar
        history={{
          sessions: sessions.data?.data, loading: sessions.isLoading, total: sessions.data?.total || 0,
          active: session, onOpen: (id) => open(id), onRename: rename, onDelete: remove,
          onViewAll: () => setShowAll(true), showingAll: showAll,
        }}
        onNew={newChat}
        collapsed={collapsed} onCollapse={toggleCollapse} drawerOpen={drawer} onCloseDrawer={() => setDrawer(false)}
      />
      <div className="cx-main">
        <header className="cx-head">
          <button className="cx-icon mob" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu aria-hidden="true" /></button>
          {collapsed && <button className="cx-icon desk" onClick={toggleCollapse} aria-label="Expand sidebar" title="Expand sidebar"><PanelLeft aria-hidden="true" /></button>}
          <Link href="/" className="cx-head-logo mob" aria-label="GameAkashic AI home"><Logo size={28} /></Link>
          <h1 className="cx-tab"><Sparkles aria-hidden="true" /> AI Assistant</h1>
          <span className="cx-grow" />
          <Link href="/items" className="cx-btn"><Gamepad2 aria-hidden="true" /><span className="lbl">My Games</span></Link>
          <NotificationBell />
        </header>

        <div className="cx-body" ref={scroller}>
          {!ready ? <p className="cx-muted center">Loading…</p> : !signedIn ? (
            <div className="cx-empty">
              <h2>What are we playing today?</h2>
              <p>Sign in to chat with GameAkashic AI and keep your history.</p>
              <Link className="cx-btn primary" href="/login?returnTo=%2Fassistant">Sign in</Link>
            </div>
          ) : empty ? (
            <div className="cx-empty">
              <h2>What are we playing today?</h2>
              <p>Get AI-powered builds, item analysis, patch insights and gameplay tips.</p>
              {composer}
              <div className="cx-suggest">
                {SUGGESTIONS.map(({ Icon, title, sub, prompt }) => (
                  <button key={title} type="button" onClick={() => { setInput(prompt); box.current?.focus(); }}>
                    <Icon aria-hidden="true" /><b>{title}</b><small>{sub}</small>
                  </button>
                ))}
              </div>
              <p className="cx-fine">No AI provider is connected yet, so answers are labeled mock replies. Game data marked &ldquo;sample&rdquo; is placeholder data.</p>
            </div>
          ) : (
            <div className="cx-thread" aria-live="polite" aria-busy={busy}>
              {loadingChat && <p className="cx-muted center" role="status">Loading chat…</p>}
              {msgs.map((m, i) => m.role === 'user' ? (
                <div key={i} className="cx-msg user"><div className="cx-bubble">{m.content}</div></div>
              ) : (
                <div key={i} className="cx-msg bot">
                  <span className="cx-ai-badge" aria-hidden="true"><Sparkles /></span>
                  <div className="cx-answer">
                    {m.mock && <span className="cx-tag">Mock answer</span>}
                    {m.content ? <Markdown text={m.content} /> : busy && i === msgs.length - 1 ? <span className="cx-typing" aria-label="Thinking"><i /><i /><i /></span> : m.failed ? <span className="cx-muted">No answer.</span> : null}
                    {m.citations && m.citations.length > 0 && (
                      <div className="cx-sources" aria-label="Sources">
                        {m.citations.map((c, j) => (
                          <span key={j} className="cx-source">{c.url ? <a href={c.url} target="_blank" rel="noreferrer noopener">{c.title}</a> : c.title}<small>{c.provider}{c.patch ? ` · ${c.patch}` : ''}</small></span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {(error || notice) && (
          <div className="cx-alert" role={error ? 'alert' : 'status'}>
            <span>{error || notice}</span>
            <button onClick={() => { setError(null); setNotice(null); }} aria-label="Dismiss">×</button>
          </div>
        )}
        {signedIn && !empty && <div className="cx-dock">{composer}<p className="cx-fine">Answers are mock replies until an AI provider is connected.</p></div>}
      </div>
    </div>
  );
}

export default function AssistantPage() {
  return <Suspense fallback={<div className="cx-loading" role="status">Loading…</div>}><Assistant /></Suspense>;
}
