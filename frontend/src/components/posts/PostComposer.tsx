'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Globe, X } from 'lucide-react';
import PackPicker, { uploadPacks } from '@/components/PackPicker';
import PhotoPicker, { uploadPhotos, type PendingPhoto } from '@/components/PhotoPicker';
import { ErrorState } from '@/components/ui';
import { api, POST_KINDS, type BuildPhoto, type Post, type PostFile, type PostInput, type PostKind } from '@/lib/api';
import { MAX_POST_PHOTOS, MAX_VIDEO_SECONDS } from '@/lib/photos';
import { useGames, useMyBuilds } from '@/lib/queries';

const PLACEHOLDER: Record<PostKind, string> = {
  build: 'What is this build good at? When should players use it?',
  tip: 'Share a quick tip other players should know…',
  strategy: 'Explain the plan step by step…',
  question: 'Ask the community. Add details so others can help…',
  discussion: 'What do you want to talk about?',
};

/**
 * "Share Post": write a community post (or edit one of yours) with optional
 * photos and an optional saved build attached. Opens as a dialog.
 */
export default function PostComposer({ initial, preset, onClose, onSaved }: {
  initial?: Post;
  preset?: { game?: string; build?: string };
  onClose: () => void;
  onSaved?: (p: Post) => void;
}) {
  const qc = useQueryClient();
  const games = useGames();
  const builds = useMyBuilds(true);
  const [kind, setKind] = useState<PostKind>(initial?.kind || (preset?.build ? 'build' : 'tip'));
  // Attaching a build makes it a Build post, unless the player already picked a type.
  const [kindPicked, setKindPicked] = useState(!!initial);
  const [title, setTitle] = useState(initial?.title || '');
  const [body, setBody] = useState(initial?.body || '');
  const [game, setGame] = useState(initial ? initial.game?.slug || '' : preset?.game || '');
  const [build, setBuild] = useState(initial ? initial.build?.id || '' : preset?.build || '');
  const [kept, setKept] = useState<BuildPhoto[]>(initial?.photos || []);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [keptPacks, setKeptPacks] = useState<PostFile[]>(initial?.files || []);
  const [packs, setPacks] = useState<File[]>([]);
  const [note, setNote] = useState('');
  // Set once the post exists, so retrying after a failed photo upload doesn't post twice.
  const [savedId, setSavedId] = useState<string | null>(initial?.id || null);

  const myBuilds = builds.data?.data || [];
  const chosen = myBuilds.find((b) => b.id === build);
  // A preset build fills in the title and game the first time the builds load.
  const [filled, setFilled] = useState(false);
  if (!filled && !initial && chosen) {
    setFilled(true);
    if (!title) setTitle(chosen.title);
    if (!game) setGame(chosen.game.slug);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = useMutation({
    mutationFn: async () => {
      const input: PostInput = { kind, title, body, game, build };
      let post: Post;
      if (savedId) post = await api<Post>(`/posts/${savedId}`, { method: 'PATCH', json: input });
      else {
        post = await api<Post>('/posts', { method: 'POST', json: input });
        setSavedId(post.id);
      }
      for (const p of initial?.photos || []) {
        if (!kept.some((k) => k.id === p.id)) post = await api<Post>(`/posts/${post.id}/photos/${p.id}`, { method: 'DELETE' });
      }
      for (const f of initial?.files || []) {
        if (!keptPacks.some((k) => k.id === f.id)) post = await api<Post>(`/posts/${post.id}/files/${f.id}`, { method: 'DELETE' });
      }
      await uploadPacks(post.id, [...packs], setNote, (res, f) => {
        post = res;
        setKeptPacks(res.files);
        setPacks((cur) => cur.filter((x) => x !== f));
      });
      await uploadPhotos<Post>(`/posts/${post.id}/photos`, [...pending], setNote, (res, p) => {
        post = res;
        setKept(res.photos);
        setPending((cur) => cur.filter((x) => x !== p));
      });
      return post;
    },
    onError: () => setNote(''),
    onSuccess: (post) => {
      qc.invalidateQueries({ queryKey: ['posts'] });
      if (build) {
        qc.invalidateQueries({ queryKey: ['my-builds'] });
        qc.invalidateQueries({ queryKey: ['builds'] });
        qc.invalidateQueries({ queryKey: ['build', build] });
      }
      onSaved?.(post);
      onClose();
    },
  });

  return (
    <div className="pmodal-wrap" role="presentation" onMouseDown={onClose}>
      <div className="pmodal" role="dialog" aria-modal="true" aria-labelledby="pc-title" onMouseDown={(e) => e.stopPropagation()}>
        <div className="pmodal-h">
          <h2 id="pc-title">{initial ? 'Edit post' : 'Share Post'}</h2>
          <button type="button" className="iconbtn" aria-label="Close" onClick={onClose}><X className="i" /></button>
        </div>
        <form className="form pmodal-b" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <div role="radiogroup" aria-label="Post type" className="toolbar2" style={{ margin: 0 }}>
            {POST_KINDS.map((k) => (
              <button type="button" key={k.key} role="radio" aria-checked={kind === k.key} className={`chip ${kind === k.key ? 'active' : ''}`} onClick={() => { setKind(k.key); setKindPicked(true); }}>{k.label}</button>
            ))}
          </div>
          <label><span>Title</span><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required autoFocus /></label>
          <label><span>Post</span><textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} rows={6} placeholder={PLACEHOLDER[kind]} /></label>
          <div className="row">
            <label>
              <span>Game</span>
              <select value={game} onChange={(e) => setGame(e.target.value)}>
                <option value="">General (no particular game)</option>
                {games.data?.data.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
              </select>
            </label>
            <label>
              <span>Attach a saved build (optional)</span>
              <select value={build} onChange={(e) => {
                const id = e.target.value;
                setBuild(id);
                const b = myBuilds.find((x) => x.id === id);
                if (b) setGame(b.game.slug);
                if (b && !kindPicked) setKind('build');
              }} disabled={builds.isLoading}>
                <option value="">{builds.isLoading ? 'Loading your builds…' : myBuilds.length ? 'No build' : 'You have no saved builds yet'}</option>
                {myBuilds.map((b) => <option key={b.id} value={b.id}>{b.title} · {b.game.name}</option>)}
              </select>
            </label>
          </div>
          {chosen?.visibility === 'private' && (
            <p className="pc-hint"><Globe className="i tiny" /> Sharing makes this build public, so players can open and copy it.</p>
          )}
          <PhotoPicker kept={kept} pending={pending} max={MAX_POST_PHOTOS} onKept={setKept} onPending={setPending} note={note} onNote={setNote}
            label={`Images and video (optional): up to ${MAX_POST_PHOTOS} screenshots, maps or results (JPEG, PNG or WebP), and one short clip (MP4, MOV or WebM, up to ${MAX_VIDEO_SECONDS} seconds and 30 MB).`} />
          {(game === 'minecraft' || keptPacks.length > 0 || packs.length > 0) && (
            <PackPicker kept={keptPacks} pending={packs} onKept={setKeptPacks} onPending={setPacks} />
          )}
          {save.error && <ErrorState error={save.error} />}
          <div className="page-actions" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn-primary" disabled={save.isPending || !title.trim()}>{save.isPending ? 'Saving…' : initial ? 'Save changes' : 'Publish post'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
