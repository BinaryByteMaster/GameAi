import Link from 'next/link';
import { Logo } from '@/components/ui';
import '@/styles/legal.css';

// Public pages (no sign-in needed): Privacy Policy, Terms of Service, Data deletion.
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg">
      <header className="lg-head">
        <Link href="/" className="lg-logo"><Logo size={30} /><b>GameAkashic <span>AI</span></b></Link>
        <nav aria-label="Legal">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/data-deletion">Data deletion</Link>
        </nav>
      </header>
      <main className="lg-main" id="main">{children}</main>
      <footer className="lg-foot">
        <Link href="/">Home</Link><Link href="/login">Sign in</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/data-deletion">Data deletion</Link>
      </footer>
    </div>
  );
}
