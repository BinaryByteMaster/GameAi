'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, Lock, LogIn, Mail, Plus, User } from 'lucide-react';
import { authMode, readAuthError, supabase, useAuth } from '@/lib/auth';
import { ApiError } from '@/lib/api';
import FanNotice from '@/components/FanNotice';

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
);
const DiscordIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#5865f2" d="M19.3 5.3A17 17 0 0015 4l-.5 1a15.6 15.6 0 00-5 0L9 4a17 17 0 00-4.3 1.3C2 9.4 1.3 13.4 1.6 17.3A17 17 0 006.9 20l1.1-1.8a11 11 0 01-1.7-.8l.4-.3a12 12 0 0010.6 0l.4.3a11 11 0 01-1.7.8l1.1 1.8a17 17 0 005.3-2.7c.4-4.6-.7-8.5-3.1-12zM8.5 14.9c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1zm7 0c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1z" /></svg>
);
const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1877F2" /><path fill="#fff" d="M13.4 22.9v-7.6h2.6l.4-3h-3V10.4c0-.9.3-1.5 1.5-1.5h1.6V6.2c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.7v3h2.6v7.5c1 .2 2.1.2 3.1.1z" /></svg>
);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 100 }, (_, i) => THIS_YEAR - i);
const GENDERS: [string, string, string][] = [['female', 'Female', '♀'], ['male', 'Male', '♂'], ['other', 'Other', '⚬']];
const STRENGTH = ['too short', 'weak', 'fair', 'good', 'strong'];

// 0 = under 8 characters; then one point each for length 12+, mixed case, digits and symbols.
function scorePassword(p: string) {
  if (p.length < 8) return 0;
  const extra = [p.length >= 12, /[a-z]/.test(p) && /[A-Z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;
  return Math.min(4, 1 + extra);
}

// Returns YYYY-MM-DD, or an error message.
function checkBirthday(d: { m: string; d: string; y: string }): { iso?: string; error?: string } {
  if (!d.m || !d.d || !d.y) return { error: 'Choose your birthday.' };
  const y = Number(d.y), m = Number(d.m), day = Number(d.d);
  const dt = new Date(Date.UTC(y, m - 1, day));
  if (dt.getUTCMonth() !== m - 1) return { error: 'That date doesn\u2019t exist.' };
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < day)) age--;
  if (age < 13) return { error: 'You must be at least 13 to create an account.' };
  return { iso: `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}` };
}

function safeReturn(r: string | null) {
  return r && r.startsWith('/') && !r.startsWith('//') ? r : '/';
}

// Background pictures, one for each kind of game (sources in tools/preview-art/SOURCES.md).
const GENRES = [['racing', 'Racing'], ['survival', 'Survival'], ['fps', 'FPS'], ['moba', 'MOBA']] as const;

function TitleArt({ genre }: { genre: number }) {
  // Load the first picture alone, then the rest so later changes fade smoothly.
  const [all, setAll] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAll(true), 1500);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="auth-art" aria-hidden="true">
      {GENRES.map(([id], i) => (all || i === genre) && <div key={id} className={i === genre ? 'on' : ''} style={{ backgroundImage: `url(/img/login/${id}.jpg)` }} />)}
    </div>
  );
}

function Login() {
  const router = useRouter();
  const params = useSearchParams();
  const returnTo = safeReturn(params.get('returnTo'));
  const { devSignIn, signedIn, ready } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>(params.get('mode') === 'signup' ? 'signup' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'err' | 'info'; text: string } | null>(null);
  const [dob, setDob] = useState({ m: '', d: '', y: '' });
  const [gender, setGender] = useState('');
  const strength = scorePassword(password);
  const [genre, setGenre] = useState(0);
  const [picked, setPicked] = useState(false);

  // Change the background every 8 seconds until the visitor picks one.
  useEffect(() => {
    if (picked || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setGenre((g) => (g + 1) % GENRES.length), 8000);
    return () => clearInterval(t);
  }, [picked]);

  useEffect(() => {
    // Show why a social sign-in failed (from ?authError= or the provider's own error params).
    const e = params.get('authError') || readAuthError();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read browser-only URL state after hydration
    if (e) setMsg({ tone: 'err', text: `Sign-in didn't finish: ${e.slice(0, 200)}` });
  }, [params]);
  useEffect(() => {
    if (ready && signedIn) router.replace(returnTo);
  }, [ready, signedIn, router, returnTo]);

  const live = authMode === 'supabase';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setMsg(null);
    let meta: Record<string, string> = {};
    if (mode === 'signup') {
      const tag = name.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg({ tone: 'err', text: 'Enter a valid email address.' });
      if (tag.length < 2) return setMsg({ tone: 'err', text: 'Choose a gamer tag of at least 2 characters.' });
      if (password.length < 8) return setMsg({ tone: 'err', text: 'Your password needs at least 8 characters.' });
      const b = checkBirthday(dob);
      if (b.error) return setMsg({ tone: 'err', text: b.error });
      meta = { full_name: tag, gamer_tag: tag, birth_date: b.iso! };
      if (gender) meta.gender = gender;
    }
    setBusy(true);
    const res = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: meta, emailRedirectTo: `${location.origin}/login` } });
    setBusy(false);
    if (res.error) setMsg({ tone: 'err', text: res.error.message });
    else if (mode === 'signup' && !res.data.session) setMsg({ tone: 'info', text: 'Check your email to confirm your account, then log in.' });
  }

  async function oauth(provider: 'google' | 'discord' | 'facebook') {
    if (!supabase) return;
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${location.origin}/login?returnTo=${encodeURIComponent(returnTo)}` } });
    if (error) setMsg({ tone: 'err', text: error.message });
  }

  async function forgot() {
    if (!supabase || !email) return setMsg({ tone: 'info', text: 'Type your email address above first.' });
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/settings` });
    setMsg(error ? { tone: 'err', text: error.message } : { tone: 'info', text: 'If that email has an account, a reset link is on its way.' });
  }

  async function dev(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await devSignIn(name.trim() || 'Dev Gamer');
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof ApiError ? err.message : 'Sign-in failed.' });
    }
    setBusy(false);
  }

  return (
    <div className="auth-body">
      <TitleArt genre={genre} />
      <div className="auth">
        <section className="auth-intro">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="auth-logo" src="/img/brand/logo-mark.png" alt="" width={200} height={190} />
            <h1 className="auth-name">GameAkashic <span>AI</span></h1>
            <p className="auth-slogan">Discover. Analyze. Optimize. Win.</p>
          </div>
          <div className="auth-genres" role="group" aria-label="Background picture">
            {GENRES.map(([id, label], i) => (
              <button key={id} type="button" aria-pressed={i === genre} onClick={() => { setPicked(true); setGenre(i); }}>{label}</button>
            ))}
          </div>
        </section>

        <section className="auth-card v2" aria-labelledby="title">
          <h2 id="title">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
          <p className="sub">{mode === 'login' ? 'Log in to your GameAkashic AI account' : 'Join GameAkashic AI and level up your builds'}</p>
          {msg && <div className={`login-err ${msg.tone === 'info' ? 'info' : ''}`} role={msg.tone === 'err' ? 'alert' : 'status'}>{msg.text}</div>}

          <form onSubmit={submit} noValidate>
            <div className="af">
              <div className="af-head"><label htmlFor="af-email">Email</label></div>
              <div className="field"><Mail className="i" /><input id="af-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required disabled={!live} /></div>
            </div>
            {mode === 'signup' && (
              <div className="af">
                <div className="af-head"><label htmlFor="af-tag">Gamer tag</label><small>Shown to others</small></div>
                <div className="field"><User className="i" /><input id="af-tag" value={name} onChange={(e) => setName(e.target.value)} placeholder="NeonFox" autoComplete="nickname" maxLength={32} required disabled={!live} /></div>
              </div>
            )}
            <div className="af">
              <div className="af-head"><label htmlFor="af-pass">Password</label>{mode === 'signup' && <small>8+ characters</small>}</div>
              <div className="field"><Lock className="i" />
                <input id="af-pass" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={8} disabled={!live} />
                <button type="button" className="peek" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff className="i" /> : <Eye className="i" />}</button>
              </div>
              {mode === 'signup' && (
                <div className="pw-meter" aria-label={`Password strength: ${STRENGTH[strength]}`} role="img">
                  {[0, 1, 2, 3].map((i) => <span key={i} className={i < strength ? `on s${strength}` : ''} />)}
                </div>
              )}
            </div>
            {mode === 'signup' && (
              <>
                <fieldset className="af">
                  <div className="af-head"><legend>Birthday</legend><small>To keep the community age-appropriate</small></div>
                  <div className="dob">
                    <select aria-label="Birth month" value={dob.m} onChange={(e) => setDob({ ...dob, m: e.target.value })} disabled={!live}>
                      <option value="">Month</option>
                      {MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
                    </select>
                    <select aria-label="Birth day" value={dob.d} onChange={(e) => setDob({ ...dob, d: e.target.value })} disabled={!live}>
                      <option value="">Day</option>
                      {Array.from({ length: 31 }, (_, i) => <option key={i} value={String(i + 1)}>{i + 1}</option>)}
                    </select>
                    <select aria-label="Birth year" value={dob.y} onChange={(e) => setDob({ ...dob, y: e.target.value })} disabled={!live}>
                      <option value="">Year</option>
                      {YEARS.map((y) => <option key={y} value={String(y)}>{y}</option>)}
                    </select>
                  </div>
                </fieldset>
                <fieldset className="af">
                  <div className="af-head"><legend>Gender</legend><small>Optional</small></div>
                  <div className="gender" role="radiogroup" aria-label="Gender (optional)">
                    {GENDERS.map(([v, label, sym]) => (
                      <button key={v} type="button" role="radio" aria-checked={gender === v} className={gender === v ? 'on' : ''} onClick={() => setGender(gender === v ? '' : v)} disabled={!live}>
                        <span aria-hidden="true">{sym}</span> {label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </>
            )}
            {mode === 'login' && (
              <div className="auth-row">
                <label className="check"><input type="checkbox" defaultChecked /> Remember me</label>
                <a href="#" onClick={(e) => { e.preventDefault(); forgot(); }}>Forgot password?</a>
              </div>
            )}
            <button className="auth-submit" disabled={!live || busy}>
              {mode === 'login' ? <><LogIn className="i" /><span>Log In</span></> : <><Plus className="i" /><span>Create Account</span></>}
            </button>
            {mode === 'signup' && <p className="agree">By creating an account you agree to the <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>}
          </form>

          <div className="or"><span>or continue with</span></div>
          <div className="socials">
            <button type="button" className="soc" onClick={() => oauth('google')} aria-disabled={!live} disabled={!live} aria-label="Continue with Google" title="Google"><GoogleIcon /></button>
            <button type="button" className="soc" onClick={() => oauth('discord')} aria-disabled={!live} disabled={!live} aria-label="Continue with Discord" title="Discord"><DiscordIcon /></button>
            <button type="button" className="soc" onClick={() => oauth('facebook')} aria-disabled={!live} disabled={!live} aria-label="Continue with Facebook" title="Facebook"><FacebookIcon /></button>
          </div>

          <p className="switch">
            {mode === 'login' ? <>Don&rsquo;t have an account? <a href="?mode=signup" onClick={(e) => { e.preventDefault(); setMode('signup'); setMsg(null); }}>Sign Up</a></>
              : <>Already have an account? <a href="?mode=login" onClick={(e) => { e.preventDefault(); setMode('login'); setMsg(null); }}>Log In</a></>}
          </p>

          <nav className="auth-legal" aria-label="Legal">
            <Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Service</Link><Link href="/data-deletion">Data deletion</Link>
          </nav>

          {!live && (
            <form className="dev-box" onSubmit={dev}>
              <p>Supabase isn&apos;t connected yet, so email and social sign-in are off. For local testing, use the development sign-in:</p>
              <label className="field"><User className="i" /><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" aria-label="Your name" /></label>
              <button className="auth-submit" disabled={busy}><span>Continue (development only)</span></button>
            </form>
          )}
        </section>
      </div>
      <footer className="auth-notice"><FanNotice /></footer>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><Login /></Suspense>;
}
