'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ErrorState, PageHeader, Panel, SignInPrompt, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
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

  const save = useMutation({
    mutationFn: () => api('/me', { method: 'PATCH', json: { display_name: name, bio, is_public: isPublic, preferences: { ...me?.profile.preferences, default_game: defaultGame } } }),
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
    </>
  );
}
