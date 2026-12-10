'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Check, Crown, Lock, Sparkles, Trash2, Zap } from 'lucide-react';
import { ErrorState, PageHeader, Panel, SignInPrompt, Skeleton } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { authMode, useAuth } from '@/lib/auth';
import { useGames } from '@/lib/queries';

export default function SettingsPage() {
  const { ready, signedIn, me } = useAuth();
  if (!ready) return <Skeleton />;
  if (!signedIn || !me) return (<><PageHeader title="Settings" /><SignInPrompt what="change your settings" /></>);
  return <SettingsForm key={me.profile.id} />;
}

function SettingsForm() {
  const { me, refresh, signOut } = useAuth();
  const games = useGames();
  const [name, setName] = useState(me!.profile.display_name);
  const [bio, setBio] = useState(me!.profile.bio || '');
  const [isPublic, setIsPublic] = useState(me!.profile.is_public);
  const [defaultGame, setDefaultGame] = useState(String(me!.profile.preferences?.default_game || ''));
  const [saved, setSaved] = useState(false);
  const lockedDob = me!.profile.birth_date;
  const [dob, setDob] = useState('');

  const save = useMutation({
    mutationFn: () => api('/me', { method: 'PATCH', json: { display_name: name, bio, is_public: isPublic, preferences: { ...me?.profile.preferences, default_game: defaultGame }, ...(!lockedDob && dob ? { birth_date: dob } : {}) } }),
    onSuccess: async () => { await refresh(); setSaved(true); },
  });

  return (
    <>
      <PageHeader title="Settings" sub="Your account, privacy and preferences." />
      <form className="grid2" onSubmit={(e) => { e.preventDefault(); setSaved(false); save.mutate(); }}>
        <Panel title="Account">
          <div className="form pad">
            <label><span>Display name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required /></label>
            <label><span>Email</span><input className="input" value={me?.email || ''} disabled /></label>
            {lockedDob ? (
              <label><span>Date of birth</span>
                <span className="dob-locked"><input className="input" value={new Date(lockedDob + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })} disabled aria-describedby="dob-note" /><Lock className="i sm" aria-hidden="true" /></span>
                <small id="dob-note" className="muted">Your date of birth can&rsquo;t be changed.</small>
              </label>
            ) : (
              <label><span>Date of birth</span>
                <input className="input" type="date" value={dob} max={new Date().toISOString().slice(0, 10)} min="1900-01-01" onChange={(e) => setDob(e.target.value)} aria-describedby="dob-note" />
                <small id="dob-note" className="muted">You can set this once. After you save it, it can&rsquo;t be changed.</small>
              </label>
            )}
            <label><span>Bio</span><textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500} /></label>
            <small className="muted">Signed in with {authMode === 'supabase' ? 'Supabase' : 'the local development sign-in'}.</small>
          </div>
        </Panel>
        <Panel title="Privacy and preferences">
          <div className="form pad">
            <label className="check-row"><input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} /> Show my profile and public builds to others</label>
            <small className="muted">Builds are private by default. Only builds you publish are visible to anyone else.</small>
            <label><span>Default game</span>
              <select value={defaultGame} onChange={(e) => setDefaultGame(e.target.value)}>
                <option value="">None</option>
                {games.data?.data.map((g) => <option key={g.id} value={g.slug}>{g.name}</option>)}
              </select>
            </label>
            {save.error && <ErrorState error={save.error} />}
            <div className="page-actions">
              <button className="btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save changes'}</button>
              {saved && <span className="muted" role="status" style={{ alignSelf: 'center' }}>Saved</span>}
              <button type="button" className="btn-ghost" onClick={() => signOut()}>Sign out</button>
            </div>
          </div>
        </Panel>
      </form>
      <Plans current={me!.profile.plan} />
      <DeleteAccount />
    </>
  );
}

// Deletes the signed-in user's account. The API also requires a sign-in within the
// last 10 minutes (identity check) and the typed word DELETE.
function DeleteAccount() {
  const { signOut } = useAuth();
  const router = useRouter();
  const [text, setText] = useState('');
  const [needReauth, setNeedReauth] = useState(false);
  const del = useMutation({
    mutationFn: () => api<{ deleted: boolean; sign_in_record_deleted: boolean }>('/me', { method: 'DELETE', json: { confirm: text } }),
    onSuccess: async (r) => {
      await signOut();
      router.replace(`/data-deletion?deleted=${r.sign_in_record_deleted ? 'all' : 'data'}`);
    },
    onError: (e) => { if (e instanceof ApiError && e.code === 'reauth_required') setNeedReauth(true); },
  });
  const reauth = async () => {
    await signOut();
    router.push('/login?returnTo=%2Fsettings%23delete');
  };
  return (
    <section id="delete" className="panel danger-zone" aria-labelledby="del-h">
      <div className="pad">
        <h2 id="del-h"><Trash2 className="i" aria-hidden="true" /> Delete account</h2>
        <p className="muted">
          This permanently deletes your profile, all your builds (public and private), reviews, saved builds, Ask AI chats and
          notifications, and your sign-in record. It can&rsquo;t be undone. <Link href="/data-deletion">What gets deleted</Link>
        </p>
        {needReauth ? (
          <div className="dz-reauth" role="alert">
            <p>For your safety, sign in again first. Then come back here and delete your account within 10 minutes.</p>
            <button type="button" className="btn-ghost" onClick={reauth}>Sign in again</button>
          </div>
        ) : (
          <form className="dz-form" onSubmit={(e) => { e.preventDefault(); if (text === 'DELETE') del.mutate(); }}>
            <label htmlFor="dz-confirm">Type <b>DELETE</b> to confirm</label>
            <div className="dz-row">
              <input id="dz-confirm" className="input" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" spellCheck={false} />
              <button className="btn-danger" disabled={text !== 'DELETE' || del.isPending}>{del.isPending ? 'Deleting…' : 'Delete my account'}</button>
            </div>
            {del.error && !(del.error instanceof ApiError && del.error.code === 'reauth_required') && <ErrorState error={del.error} />}
          </form>
        )}
      </div>
    </section>
  );
}

const PLANS = [
  { id: 'free', name: 'Free', Icon: Zap, price: '$0', note: 'forever',
    features: ['Ask AI', 'Game Hub, Item Explorer and guides', 'Create, publish and copy builds', 'Saved Builds from other players'] },
  { id: 'standard', name: 'Standard', Icon: Sparkles, price: null, note: 'per month',
    features: ['Everything in Free', 'More AI questions', 'Build Optimizer runs', 'Priority support'] },
  { id: 'plus', name: 'Plus', Icon: Crown, price: null, note: 'per month',
    features: ['Everything in Standard', 'Highest AI limits', 'Simulator and Meta Analyzer', 'Early access to new games'] },
] as const;

/** Plan tiers. Display only: paid plans are not on sale yet. */
function Plans({ current }: { current: string }) {
  return (
    <Panel title="Your plan">
      <div className="plans">
        {PLANS.map((p) => (
          <div key={p.id} className={`plan ${p.id} ${current === p.id ? 'current' : ''}`}>
            {current === p.id ? <span className="tag">Current plan</span> : <span className="tag" style={{ borderColor: '#f5b544', color: '#f5b544' }}>Coming soon</span>}
            <h3><p.Icon className="i" /> {p.name}</h3>
            <div className="price">{p.price ? <><b>{p.price}</b> {p.note}</> : <span className="muted">Price to be announced</span>}</div>
            <ul>{p.features.map((f) => <li key={f}><Check aria-hidden="true" />{f}</li>)}</ul>
            {current === p.id
              ? <button className="btn-ghost" disabled>Your plan</button>
              : <button className="btn-primary" disabled title="Paid plans are not available yet">Upgrade to {p.name}</button>}
          </div>
        ))}
      </div>
    </Panel>
  );
}
