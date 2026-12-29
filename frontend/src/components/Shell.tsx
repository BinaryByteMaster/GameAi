'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Gamepad2, Menu, PanelLeft, Search } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Logo } from './ui';
import NotificationBell from './NotificationBell';
import ChatSidebar, { useSidebarCollapsed } from './chat/ChatSidebar';
import { useBuildHistory } from './useBuildHistory';

// Every page except Ask AI uses this shell. It has the same sidebar as Ask AI (without chat
// history; Explore Builds shows My Builds there instead), and the sidebar's hidden state is
// shared with Ask AI on this device.
export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname() || '/';
  const router = useRouter();
  const { signedIn, ready } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, toggleCollapse] = useSidebarCollapsed();
  const searchRef = useRef<HTMLInputElement>(null);
  const builds = useBuildHistory();

  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setDrawer(false);
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape') setDrawer(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className={`cx cx-shell ${collapsed ? 'side-collapsed' : ''}`}>
      <ChatSidebar history={builds.history} onNew={builds.onNew} newLabel="New build" collapsed={collapsed} onCollapse={toggleCollapse} drawerOpen={drawer} onCloseDrawer={() => setDrawer(false)} />
      <div className="cx-main">
        <header className="cx-head">
          <button className="cx-icon mob" onClick={() => setDrawer(true)} aria-label="Open menu" aria-expanded={drawer}><Menu aria-hidden="true" /></button>
          {collapsed && <button className="cx-icon desk" onClick={toggleCollapse} aria-label="Expand sidebar" title="Expand sidebar"><PanelLeft aria-hidden="true" /></button>}
          <Link href="/" className="cx-head-logo mob" aria-label="GameAkashic AI home"><Logo size={28} /></Link>
          <form
            className="cx-ask"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const q = searchRef.current?.value.trim();
              if (q) router.push(`/assistant?q=${encodeURIComponent(q)}`);
            }}
          >
            <Search aria-hidden="true" />
            <input ref={searchRef} name="q" placeholder="Ask anything about your games..." aria-label="Ask GameAkashic AI" />
            <kbd>Ctrl K</kbd>
          </form>
          <span className="cx-grow" />
          <Link href="/items" className="cx-btn"><Gamepad2 aria-hidden="true" /><span className="lbl">My Games</span></Link>
          {ready && signedIn && <NotificationBell />}
        </header>

        <main id="main">{children}</main>
        <footer className="legal">
          <nav className="legal-links" aria-label="Legal">
            <Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Service</Link><Link href="/data-deletion">Data deletion</Link>
          </nav>
          GameAkashic AI was created under Riot Games&apos; &quot;Legal Jibber Jabber&quot; policy using assets owned by Riot Games. Riot Games does not
          endorse or sponsor this project. GameAkashic AI isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially
          involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered
          trademarks of Riot Games, Inc. Not an official Minecraft
          website. Not approved by or associated with Mojang or Microsoft. Other game names are trademarks of their owners and are used
          only to refer to their games.
        </footer>
      </div>
    </div>
  );
}
