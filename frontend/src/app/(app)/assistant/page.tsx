'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, MessageSquarePlus, Send, Square } from 'lucide-react';
import { ErrorState, Note, PageHeader, Panel, SignInPrompt, Skeleton } from '@/components/ui';
import { api, streamChat, type ChatMessage, type ChatSession, type Citation, type List } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useGames } from '@/lib/queries';

type Msg = { role: 'user' | 'assistant'; content: string; citations?: Citation[]; mock?: boolean };

function Assistant() {
  const params = useSearchParams();
  const { signedIn, ready } = useAuth();
  const qc = useQueryClient();
  const games = useGames();
  const [game, setGame] = useState('league-of-legends');
  const [session, setSession] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState(params.get('q') || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [mock, setMock] = useState<boolean | null>(null);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const sessions = useQuery({ queryKey: ['sessions'], queryFn: () => api<List<ChatSession>>('/chat/sessions?per_page=30'), enabled: signedIn });

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs]);

  async function open(id: string) {
    setSession(id);
    setError(null);
    const r = await api<{ data: ChatMessage[] }>(`/chat/sessions/${id}/messages`);
    setMsgs(r.data.map((m) => ({ role: m.role, content: m.content, citations: m.citations, mock: m.is_mock })));
  }

  async function send(text: string) {
    text = text.trim();
    if (!text || busy) return;
    setInput('');
    setError(null);
    setBusy(true);
    setMsgs((m) => [...m, { role: 'user', content: text }, { role: 'assistant', content: '' }]);
    const ctl = new AbortController();
    abort.current = ctl;
    const patchLast = (f: (m: Msg) => Msg) => setMsgs((all) => [...all.slice(0, -1), f(all[all.length - 1])]);
    try {
      await streamChat({ message: text, game: session ? undefined : game || undefined, session_id: session || undefined }, {
        meta: (m) => { setSession(m.session_id); setMock(m.mock); patchLast((x) => ({ ...x, mock: m.mock })); },
        delta: (t) => patchLast((x) => ({ ...x, content: x.content + t })),
        done: (c) => patchLast((x) => ({ ...x, citations: c })),
      }, ctl.signal);
      qc.invalidateQueries({ queryKey: ['sessions'] });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e);
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  if (!ready) return <Skeleton />;
  if (!signedIn) return (<><PageHeader title="Ask AI" /><SignInPrompt what="chat with GameAkashic AI and keep your history" /></>);

  return (
    <>
      <PageHeader title={<>Ask GameAkashic <span className="ai">AI</span></>} sub="Answers cite their sources and the patch they apply to. Numbers come from the game data and calculators, not from the language model." />
      {mock !== false && <Note>No AI provider is connected yet, so answers are clearly labeled mock replies. A hosted provider is chosen in phase P4.</Note>}
      <div className="chat2">
        <Panel className="hist2" title="History">
          <button onClick={() => { setSession(null); setMsgs([]); }} className={!session ? 'on' : ''}><MessageSquarePlus className="i sm" /> New chat</button>
          {sessions.data?.data.map((s) => (
            <button key={s.id} className={session === s.id ? 'on' : ''} onClick={() => open(s.id)}>{s.title}</button>
          ))}
        </Panel>
        <section className="panel convo">
          <div className="msgs" aria-live="polite">
            {msgs.length === 0 && <p className="muted" style={{ margin: 'auto', textAlign: 'center' }}>Ask about items, builds or patch changes. Pick a game below for context.</p>}
            {msgs.map((m, i) => (
              <div key={i} className={`bubble ${m.role}`}>
                {m.content || (busy && i === msgs.length - 1 ? '…' : '')}
                {m.role === 'assistant' && m.citations && m.citations.length > 0 && (
                  <div className="cites">{m.citations.map((c, j) => <span key={j}>{c.url ? <a href={c.url} target="_blank" rel="noreferrer noopener">{c.title}</a> : c.title} · {c.provider}{c.patch ? ` · ${c.patch}` : ''}</span>)}</div>
                )}
              </div>
            ))}
            <div ref={end} />
          </div>
          {error != null && <div className="pad"><ErrorState error={error} /></div>}
          <form className="composer" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <select className="input" value={game} onChange={(e) => setGame(e.target.value)} disabled={!!session} aria-label="Game context">
              <option value="">No game</option>
              {games.data?.data.map((g) => <option key={g.id} value={g.slug}>{g.name}{g.current_version ? ` (${g.current_version})` : ''}</option>)}
            </select>
            <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask a question…" aria-label="Message" maxLength={4000} />
            <button type="button" className="iconbtn" disabled title="Screenshot questions need a connected AI provider (phase P4)" aria-label="Attach screenshot"><ImagePlus className="i" /></button>
            {busy ? (
              <button type="button" className="btn-ghost" onClick={() => abort.current?.abort()}><Square className="i sm" /> Stop</button>
            ) : (
              <button className="btn-primary" disabled={!input.trim()}><Send className="i sm" /> Send</button>
            )}
          </form>
        </section>
      </div>
    </>
  );
}

export default function AssistantPage() {
  return <Suspense fallback={<Skeleton />}><Assistant /></Suspense>;
}
