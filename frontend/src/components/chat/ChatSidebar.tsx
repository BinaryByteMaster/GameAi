'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3, BookOpen, Bookmark, Boxes, ChevronDown, Compass, FlaskConical, Gamepad2, Home, Layers,
  LogOut, MessageSquare, PanelLeft, Pencil, Plus, Search, Settings, Share2, Trash2, User, Wand2, X, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Logo } from '@/components/ui';

type NavItem = { href: string; label: string; Icon: typeof Home; match?: (p: string) => boolean };
const WORKSPACE: NavItem[] = [
  { href: '/', label: 'Home', Icon: Home, match: (p) => p === '/' },
  { href: '/assistant', label: 'Ask AI', Icon: MessageSquare },
  { href: '/games', label: 'Game Hub', Icon: Gamepad2, match: (p) => p.startsWith('/games') && !p.endsWith('/items') && !p.endsWith('/characters') },
  { href: '/my-builds', label: 'Build Lab', Icon: Layers },
  { href: '/builds', label: 'Explore Builds', Icon: Compass, match: (p) => p.startsWith('/builds') },
  { href: '/guides', label: 'Guides', Icon: BookOpen },
];
const TOOLS: NavItem[] = [
  { href: '/optimizer', label: 'Build Optimizer', Icon: Wand2 },
  { href: '/simulator', label: 'Simulator', Icon: FlaskConical },
  { href: '/analytics', label: 'Meta Analyzer', Icon: BarChart3 },
  { href: '/items', label: 'Item Explorer', Icon: Boxes, match: (p) => p === '/items' || p.endsWith('/items') || p.endsWith('/characters') },
];
const isOn = (n: NavItem, path: string) => (n.match ? n.match(path) : path === n.href || path.startsWith(n.href + '/'));

function groupOf(iso: string) {
  const d = new Date(iso);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const diff = (start.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000;
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return 'Previous 7 days';
  if (diff < 30) return 'Previous 30 days';
  return 'Older';
}

/** One row of a history list: a chat (Ask AI) or a build (Explore Builds). */
export type HistoryEntry = { id: string; title: string; updated_at: string; hint?: string };

// History is shown on Ask AI (chats) and Explore Builds (My Builds); other pages pass none.
export type HistoryProps = {
  /** Heading of the section, e.g. "History" or "My Builds". */
  label?: string;
  /** What one entry is called, e.g. "chat" or "build" (used in labels and messages). */
  noun?: string;
  Icon?: LucideIcon;
  /** The delete dialog's explanation for one entry. */
  deleteText?: (title: string) => string;
  /** Adds a share button to each entry when set. */
  onShare?: (id: string) => void;
  sessions: HistoryEntry[] | undefined;
  loading: boolean;
  total: number;
  active: string | null;
  onOpen: (id: string) => void;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onViewAll: () => void;
  showingAll: boolean;
};

type Props = {
  history?: HistoryProps;
  onNew?: () => void;
  /** Text of the button that calls onNew (default "New chat"). */
  newLabel?: string;
  collapsed: boolean;
  onCollapse: () => void;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
};

const COLLAPSE_KEY = 'gak.chatSidebar';

/** Whether the desktop sidebar is hidden. Remembered on this device and shared by every page. */
export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read a browser-only preference after hydration
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === 'hidden');
  }, []);
  const toggle = () => setCollapsed((v) => {
    localStorage.setItem(COLLAPSE_KEY, v ? 'shown' : 'hidden');
    return !v;
  });
  return [collapsed, toggle] as const;
}

export default function ChatSidebar(p: Props) {
  const { signedIn, me, signOut } = useAuth();
  const router = useRouter();
  const path = usePathname() || '/';
  const h = p.history;
  const [histOpen, setHistOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [confirm, setConfirm] = useState<HistoryEntry | null>(null);
  const noun = h?.noun || 'chat';
  const HIcon = h?.Icon || MessageSquare;
  const [menu, setMenu] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);
  const name = me?.profile.display_name || 'Guest';

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => { if (userRef.current && e.target instanceof Node && !userRef.current.contains(e.target)) setMenu(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menu]);

  const groups = useMemo(() => {
    const list = (h?.sessions || []).filter((s) => !query || s.title.toLowerCase().includes(query.toLowerCase()));
    const g: [string, HistoryEntry[]][] = [];
    for (const s of list) {
      const k = groupOf(s.updated_at);
      const last = g[g.length - 1];
      if (last && last[0] === k) last[1].push(s); else g.push([k, [s]]);
    }
    return g;
  }, [h?.sessions, query]);

  const saveRename = async (id: string) => {
    const t = draft.trim();
    setEditing(null);
    if (t && h) await h.onRename(id, t);
  };

  return (
    <>
      <aside className={`cx-side ${p.collapsed ? 'collapsed' : ''} ${p.drawerOpen ? 'open' : ''}`} aria-label="Sidebar">
        <div className="cx-brand">
          <Link href="/" className="cx-logo"><Logo size={34} /><b>GameAkashic <span>AI</span></b></Link>
          <button className="cx-icon desk" onClick={p.onCollapse} aria-label="Collapse sidebar" title="Collapse sidebar"><PanelLeft aria-hidden="true" /></button>
          <button className="cx-icon mob" onClick={p.onCloseDrawer} aria-label="Close menu"><X aria-hidden="true" /></button>
        </div>
        {p.onNew && <button className="cx-new" onClick={p.onNew}><Plus aria-hidden="true" /> {p.newLabel || 'New chat'}</button>}

        <div className="cx-scroll">
          <nav aria-label="Workspace" className="cx-nav">
            {WORKSPACE.map((n) => (
              <Link key={n.href} href={n.href} className={isOn(n, path) ? 'on' : ''} aria-current={isOn(n, path) ? 'page' : undefined}><n.Icon aria-hidden="true" />{n.label}</Link>
            ))}
          </nav>

          {signedIn && h && (
            <section className="cx-hist" aria-labelledby="cx-hist-label">
              <div className="cx-hist-head">
                <h4 id="cx-hist-label">{h.label || 'History'}</h4>
                <span className="cx-grow" />
                {histOpen && <button className="cx-icon sm" aria-label={`Search ${noun}s`} aria-pressed={searching} onClick={() => { setSearching((v) => !v); setQuery(''); }}><Search aria-hidden="true" /></button>}
                <button className="cx-icon sm" aria-expanded={histOpen} aria-label={histOpen ? 'Hide history' : 'Show history'} title={histOpen ? 'Hide history' : 'Show history'} onClick={() => setHistOpen((v) => !v)}>
                  <ChevronDown aria-hidden="true" className={histOpen ? 'cx-chev' : 'cx-chev rot'} />
                </button>
              </div>
              {histOpen && (
                <>
                  {searching && <input className="cx-hist-search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${noun}s`} aria-label={`Search ${noun}s`} />}
                  <div className="cx-hist-list">
                    {h.loading ? <p className="cx-muted">Loading {noun}s…</p>
                      : groups.length === 0 ? <p className="cx-muted">{query ? `No ${noun}s match.` : `No ${noun}s yet. Start one above.`}</p>
                      : groups.map(([label, items]) => (
                        <div key={label} className="cx-hist-group">
                          <h4>{label}</h4>
                          {items.map((s) => editing === s.id ? (
                            <input key={s.id} className="cx-hist-edit" autoFocus value={draft} maxLength={80} aria-label={`${noun[0].toUpperCase()}${noun.slice(1)} title`}
                              onChange={(e) => setDraft(e.target.value)} onBlur={() => saveRename(s.id)}
                              onKeyDown={(e) => { if (e.key === 'Enter') saveRename(s.id); if (e.key === 'Escape') setEditing(null); }} />
                          ) : (
                            <div key={s.id} className={`cx-hist-item ${h.active === s.id ? 'on' : ''}`}>
                              <button className="t" onClick={() => h.onOpen(s.id)} aria-current={h.active === s.id ? 'true' : undefined} title={s.hint ? `${s.title} · ${s.hint}` : s.title}>
                                <HIcon aria-hidden="true" /><span>{s.title}</span>
                              </button>
                              {h.onShare && <button className="a" aria-label={`Share ${s.title} as a post`} title="Share as a Game Hub post" onClick={() => h.onShare!(s.id)}><Share2 aria-hidden="true" /></button>}
                              <button className="a" aria-label={`Rename ${s.title}`} onClick={() => { setEditing(s.id); setDraft(s.title); }}><Pencil aria-hidden="true" /></button>
                              <button className="a" aria-label={`Delete ${s.title}`} onClick={() => setConfirm(s)}><Trash2 aria-hidden="true" /></button>
                            </div>
                          ))}
                        </div>
                      ))}
                  </div>
                  {!h.showingAll && h.total > (h.sessions?.length || 0) && <button className="cx-viewall" onClick={h.onViewAll}>View all ({h.total})</button>}
                </>
              )}
            </section>
          )}

          <nav aria-label="AI tools" className="cx-nav">
            <h4>AI Tools</h4>
            {TOOLS.map((n) => <Link key={n.href} href={n.href} className={isOn(n, path) ? 'on' : ''} aria-current={isOn(n, path) ? 'page' : undefined}><n.Icon aria-hidden="true" />{n.label}</Link>)}
          </nav>
        </div>

        <div className="cx-foot">
          <Link href="/settings" className={`cx-foot-link ${path === '/settings' ? 'on' : ''}`} aria-current={path === '/settings' ? 'page' : undefined}><Settings aria-hidden="true" /> Settings</Link>
          {signedIn ? (
            <div className="cx-user" ref={userRef}>
              <button className="cx-user-btn" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
                <span className="cx-avatar">{name[0]?.toUpperCase()}</span><span className="n">{name}</span><ChevronDown aria-hidden="true" />
              </button>
              {menu && (
                <div className="cx-user-menu" role="menu">
                  <Link role="menuitem" href="/profile"><User aria-hidden="true" /> Profile</Link>
                  <Link role="menuitem" href="/saved-builds"><Bookmark aria-hidden="true" /> Saved Builds</Link>
                  <button role="menuitem" onClick={async () => { await signOut(); router.push('/login'); }}><LogOut aria-hidden="true" /> Sign out</button>
                </div>
              )}
            </div>
          ) : (
            <Link className="cx-new ghost" href={`/login?returnTo=${encodeURIComponent(path)}`}>Sign in</Link>
          )}
        </div>
      </aside>
      {p.drawerOpen && <button className="cx-scrim" aria-label="Close menu" onClick={p.onCloseDrawer} />}

      {confirm && (
        <div className="cx-modal-wrap" role="presentation" onMouseDown={() => setConfirm(null)}>
          <div className="cx-modal" role="alertdialog" aria-modal="true" aria-labelledby="del-t" aria-describedby="del-d" onMouseDown={(e) => e.stopPropagation()}>
            <h3 id="del-t">Delete this {noun}?</h3>
            <p id="del-d">{h?.deleteText ? h.deleteText(confirm.title) : `“${confirm.title}” and all its messages will be deleted. This can’t be undone.`}</p>
            <div className="cx-modal-acts">
              <button className="cx-btn" autoFocus onClick={() => setConfirm(null)}>Cancel</button>
              <button className="cx-btn danger" onClick={async () => { const id = confirm.id; setConfirm(null); await h?.onDelete(id); }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
