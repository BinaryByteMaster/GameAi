'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { BarChart3, Eye, EyeOff, Gamepad2, Layers, Lock, LogIn, Mail, User } from 'lucide-react';
import { authMode, supabase, useAuth } from '@/lib/auth';
import { ApiError } from '@/lib/api';

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
);
const DiscordIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#5865f2" d="M19.3 5.3A17 17 0 0015 4l-.5 1a15.6 15.6 0 00-5 0L9 4a17 17 0 00-4.3 1.3C2 9.4 1.3 13.4 1.6 17.3A17 17 0 006.9 20l1.1-1.8a11 11 0 01-1.7-.8l.4-.3a12 12 0 0010.6 0l.4.3a11 11 0 01-1.7.8l1.1 1.8a17 17 0 005.3-2.7c.4-4.6-.7-8.5-3.1-12zM8.5 14.9c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1zm7 0c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1z" /></svg>
);
const SteamIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M12 2a10 10 0 00-10 9.2l5.4 2.2a2.8 2.8 0 011.6-.5h.2l2.4-3.5v-.1a3.8 3.8 0 113.8 3.8h-.1L11.9 15.6v.2a2.8 2.8 0 01-5.6.5L2.4 14.7A10 10 0 1012 2zM8.3 17.2l-1.2-.5a2.1 2.1 0 103.8-1.7 2.1 2.1 0 00-1.6-1.3 2.1 2.1 0 00-1.2.2l1.3.5a1.6 1.6 0 01-1.1 2.8zm9.8-7a2.5 2.5 0 10-2.5 2.5 2.5 2.5 0 002.5-2.5zm-4.4 0a1.9 1.9 0 111.9 1.9 1.9 1.9 0 01-1.9-1.9z" /></svg>
);
const AppleIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.8-3.5.8-.7 0-1.8-.8-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.6zM14.1 5.6c.6-.8 1.1-1.9 1-3-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.5 2.7-1.3z" /></svg>
);

function safeReturn(r: string | null) {
  return r && r.startsWith('/') && !r.startsWith('//') ? r : '/';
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
  const [hasStrip, setHasStrip] = useState(false);

  useEffect(() => {
    // Kat's local preview art strip, when present (not in git).
    const img = new Image();
    img.onload = () => setHasStrip(true);
    img.src = '/img/preview/login-strip.jpg';
  }, []);
  useEffect(() => {
    if (ready && signedIn) router.replace(returnTo);
  }, [ready, signedIn, router, returnTo]);

  const live = authMode === 'supabase';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMsg(null);
    const res = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: `${location.origin}/login` } });
    setBusy(false);
    if (res.error) setMsg({ tone: 'err', text: res.error.message });
    else if (mode === 'signup' && !res.data.session) setMsg({ tone: 'info', text: 'Check your email to confirm your account, then log in.' });
  }

  async function oauth(provider: 'google' | 'discord' | 'apple') {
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
      <div className="auth">
        <section className="auth-intro">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="auth-logo" src="/img/brand/logo-mark.png" alt="" width={200} height={190} />
          <h1 className="auth-name">GameAkashic <span>AI</span></h1>
          <p className="auth-tag">The Gaming Intelligence Platform</p>
          <hr />
          <p className="auth-slogan">Discover. Analyze.<br />Optimize. <span>Win.</span></p>
          <ul className="auth-feats">
            {[[Gamepad2, 'Game Insights', 'Meta, builds, and playstyle analysis'], [Layers, 'Build Optimizer', 'Create and refine the best builds'], [BarChart3, 'Game Hub', 'Games, data, items and guides']].map(([I, t, d]) => {
              const Icon = I as typeof Gamepad2;
              return <li key={t as string}><span className="fi"><Icon className="i" /></span><div><b>{t as string}</b><small>{d as string}</small></div></li>;
            })}
          </ul>
        </section>

        <section className="auth-card" aria-labelledby="title">
          <h2 id="title">{mode === 'login' ? 'Welcome Back' : 'Create your account'}</h2>
          <p className="sub">{mode === 'login' ? 'Log in to your GameAkashic AI account' : 'Join GameAkashic AI in a few seconds'}</p>
          {msg && <div className={`login-err ${msg.tone === 'info' ? 'info' : ''}`} role={msg.tone === 'err' ? 'alert' : 'status'}>{msg.text}</div>}

          <form onSubmit={submit} noValidate>
            {mode === 'signup' && (
              <label className="field"><User className="i" /><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Display name" autoComplete="nickname" aria-label="Display name" disabled={!live} /></label>
            )}
            <label className="field"><Mail className="i" /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" autoComplete="email" aria-label="Email address" required disabled={!live} /></label>
            <label className="field"><Lock className="i" />
              <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'signup' ? 'Password (8+ characters)' : 'Password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} aria-label="Password" required minLength={8} disabled={!live} />
              <button type="button" className="peek" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff className="i" /> : <Eye className="i" />}</button>
            </label>
            {mode === 'login' && (
              <div className="auth-row">
                <label className="check"><input type="checkbox" defaultChecked /> Remember me</label>
                <a href="#" onClick={(e) => { e.preventDefault(); forgot(); }}>Forgot password?</a>
              </div>
            )}
            <button className="auth-submit" disabled={!live || busy}><LogIn className="i" /><span>{mode === 'login' ? 'Log In' : 'Sign Up'}</span></button>
          </form>

          <div className="or"><span>or continue with</span></div>
          <div className="socials">
            <button type="button" className="soc" onClick={() => oauth('google')} aria-disabled={!live} disabled={!live} aria-label="Continue with Google" title="Google"><GoogleIcon /></button>
            <button type="button" className="soc" onClick={() => oauth('discord')} aria-disabled={!live} disabled={!live} aria-label="Continue with Discord" title="Discord"><DiscordIcon /></button>
            <button type="button" className="soc" aria-disabled="true" disabled aria-label="Steam sign-in coming later" title="Steam sign-in is coming later (Supabase has no built-in Steam provider)"><SteamIcon /></button>
            <button type="button" className="soc" onClick={() => oauth('apple')} aria-disabled={!live} disabled={!live} aria-label="Continue with Apple" title="Apple"><AppleIcon /></button>
          </div>

          <p className="switch">
            {mode === 'login' ? <>Don&rsquo;t have an account? <a href="#" onClick={(e) => { e.preventDefault(); setMode('signup'); setMsg(null); }}>Sign Up</a></>
              : <>Already have an account? <a href="#" onClick={(e) => { e.preventDefault(); setMode('login'); setMsg(null); }}>Log In</a></>}
          </p>

          {!live && (
            <form className="dev-box" onSubmit={dev}>
              <p>Supabase isn&apos;t connected yet, so email and social sign-in are off. For local testing, use the development sign-in:</p>
              <label className="field"><User className="i" /><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" aria-label="Your name" /></label>
              <button className="auth-submit" disabled={busy}><span>Continue (development only)</span></button>
            </form>
          )}
        </section>

        <aside className={`auth-strip ${hasStrip ? 'photo' : ''}`} aria-hidden="true">
          <div style={{ ['--img' as string]: 'url(/img/brand/panel-castle.jpg)' }} />
          <div style={{ ['--img' as string]: 'url(/img/brand/panel-hero.jpg)' }} />
          <div style={{ ['--img' as string]: 'url(/img/brand/panel-moon.jpg)' }} />
          <div style={{ ['--img' as string]: 'url(/img/brand/panel-valley.jpg)' }} />
        </aside>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><Login /></Suspense>;
}
