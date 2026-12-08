'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  BarChart3, Bookmark, BookOpen, Boxes, ChevronDown, Compass, FlaskConical, Gamepad2, Home, Layers, LogIn, LogOut,
  Menu, MessageSquare, PanelLeftClose, PanelLeftOpen, Search, Settings, User, Wand2,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Logo } from './ui';
import NotificationBell from './NotificationBell';

type NavItem = { href: string; label: string; Icon: typeof Home; match?: (p: string) => boolean };
const NAV: [string, NavItem[]][] = [
  ['Workspace', [
    { href: '/', label: 'Home', Icon: Home, match: (p) => p === '/' },
    { href: '/assistant', label: 'Ask AI', Icon: MessageSquare },
    { href: '/games', label: 'Game Hub', Icon: Gamepad2, match: (p) => p.startsWith('/games') && !p.endsWith('/items') },
    { href: '/my-builds', label: 'Build Lab', Icon: Layers },
    { href: '/builds', label: 'Explore Builds', Icon: Compass, match: (p) => p.startsWith('/builds') },
    { href: '/guides', label: 'Guides', Icon: BookOpen },
  ]],
  ['AI Tools', [
    { href: '/optimizer', label: 'Build Optimizer', Icon: Wand2 },
    { href: '/simulator', label: 'Simulator', Icon: FlaskConical },
    { href: '/analytics', label: 'Meta Analyzer', Icon: BarChart3 },
    { href: '/games/league-of-legends/items', label: 'Item Explorer', Icon: Boxes, match: (p) => p.endsWith('/items') },
  ]],
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname() || '/';
  const router = useRouter();
  const { signedIn, me, signOut, ready } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  // Desktop: hide the sidebar for a full-width page. Remembered on this device.
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read a browser-only preference after hydration
    setCollapsed(localStorage.getItem('gak.sidebar') === 'hidden');
  }, []);
  const toggleSidebar = () => setCollapsed((v) => {
    localStorage.setItem('gak.sidebar', v ? 'shown' : 'hidden');
    return !v;
  });
  const searchRef = useRef<HTMLInputElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setNavOpen(false);
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape') setMenuOpen(false);
    };
    // React's root is the document in the App Router, so stopPropagation can't keep this
    // listener from firing: ignore clicks inside the account menu instead.
    const onClick = (e: MouseEvent) => {
      if (userRef.current && e.target instanceof Node && userRef.current.contains(e.target)) return;
      setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick);
    };
  }, []);

  const name = me?.profile.display_name || 'Guest';
  const active = (n: NavItem) => (n.match ? n.match(path) : path === n.href || path.startsWith(n.href + '/'));

  return (
    <div className={`app ${navOpen ? 'nav-open' : ''} ${collapsed ? 'sb-collapsed' : ''}`}>
      <header className="topbar">
        <button className="iconbtn sb-toggle" onClick={toggleSidebar} aria-label={collapsed ? 'Show sidebar' : 'Hide sidebar'} aria-pressed={collapsed} title={collapsed ? 'Show sidebar' : 'Hide sidebar (full screen)'}>
          {collapsed ? <PanelLeftOpen className="i" /> : <PanelLeftClose className="i" />}
        </button>
        <button className="iconbtn menu-btn" aria-label="Open menu" aria-expanded={navOpen} onClick={() => setNavOpen((v) => !v)}>
          <Menu className="i" />
        </button>
        <Link className="brand" href="/">
          <Logo size={52} />
          <div>
            <b>GameAkashic <span>AI</span></b>
            <small>The Gaming Intelligence Platform</small>
          </div>
        </Link>
        <form
          className="search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = searchRef.current?.value.trim();
            if (q) router.push(`/assistant?q=${encodeURIComponent(q)}`);
          }}
        >
          <Search className="i" />
          <input ref={searchRef} name="q" placeholder="Ask anything about your games..." aria-label="Ask GameAkashic AI" />
          <kbd>Ctrl + K</kbd>
        </form>
        <div className="hright">
          {ready && signedIn && <NotificationBell className="in-shell" />}
          {!ready ? null : signedIn ? (
            <div className="user" ref={userRef}>
              <button
                className="user-btn"
                aria-haspopup="true"
                aria-expanded={menuOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen((v) => !v);
                }}
              >
                <span className="avatar"><span>{name[0]?.toUpperCase()}</span></span>
                <span className="user-meta"><b>{name}</b><small>{me?.email || 'Signed in'}</small></span>
                <ChevronDown className="i chev" />
              </button>
              {menuOpen && (
                <div className="user-menu" onClick={(e) => e.stopPropagation()}>
                  <div className="um-head"><b>{name}</b><small>{me?.email}</small></div>
                  <Link href="/profile" onClick={() => setMenuOpen(false)}><User className="i" /> Profile</Link>
                  <Link href="/saved-builds" onClick={() => setMenuOpen(false)}><Bookmark className="i" /> Saved Builds</Link>
                  <Link href="/settings" onClick={() => setMenuOpen(false)}><Settings className="i" /> Settings</Link>
                  <button onClick={async () => { setMenuOpen(false); await signOut(); router.push('/login'); }}>
                    <LogOut className="i" /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link className="btn-primary sm-inline" href={`/login?returnTo=${encodeURIComponent(path)}`}><LogIn className="i sm" /> Sign in</Link>
          )}
        </div>
      </header>

      <nav className="sidebar" aria-label="Main">
        {NAV.map(([title, items]) => (
          <div className="nav-group" key={title}>
            <h6>{title}</h6>
            {items.map((n) => (
              <Link key={n.href} href={n.href} className={active(n) ? 'active' : ''} aria-current={active(n) ? 'page' : undefined}>
                <n.Icon className="i" /><span>{n.label}</span>
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <button className="nav-scrim" aria-label="Close menu" onClick={() => setNavOpen(false)} />

      <main id="main">{children}</main>
      <footer className="legal">
        GameAkashic AI isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially
        involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered
        trademarks of Riot Games, Inc. Other game names are trademarks of their owners and are used only to refer to their games.
      </footer>
    </div>
  );
}
