'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Globe, ImagePlus, Lock, Pencil, Plus, Scale, Trash2, Wand2, X } from 'lucide-react';
import BuildCard from '@/components/BuildCard';
import { Empty, ErrorState, Note, PageHeader, Panel, SignInPrompt, Skeleton } from '@/components/ui';
import BuildItems from '@/components/BuildItems';
import { api, mediaUrl, type Build, type BuildInput, type BuildPhoto, type BuildSlot } from '@/lib/api';
import { MAX_PHOTOS, MAX_UPLOAD_BYTES, PHOTO_TYPES, shrinkPhoto } from '@/lib/photos';
import { useAuth } from '@/lib/auth';
import { useCharacters, useGames, useItemCategories, useItems, useMyBuilds } from '@/lib/queries';

type Pick = { name: string; slot: string; quantity: number | null };

const fitsSlot = (slot: BuildSlot, section: string, category: string) =>
  (!slot.sections?.length && !slot.categories?.length) || !!slot.sections?.includes(section) || !!slot.categories?.includes(category);

// One slot of a build (e.g. "Core items", "Primary weapon", "Inputs"): what is
// picked, and when open, a picker limited to the items that fit the slot.
function SlotEditor({ game, slot, picks, open, onOpen, onChange }: {
  game: string; slot: BuildSlot; picks: Pick[]; open: boolean; onOpen: () => void; onChange: (p: Pick[]) => void;
}) {
  const cats = useItemCategories(open ? game : '');
  const fitting = (cats.data?.data || []).filter((c) => fitsSlot(slot, c.section, c.name));
  const [cat, setCat] = useState(slot.default_category || '');
  const [q, setQ] = useState('');
  const chosen = fitting.find((c) => c.name === cat);
  const items = useItems(open ? game : '', {
    q,
    section: chosen && !q ? chosen.section : slot.sections || undefined,
    category: chosen && !q ? chosen.name : slot.categories || undefined,
    perPage: 60,
  });
  const full = picks.length >= slot.max;
  const add = (name: string) => {
    const p: Pick = { name, slot: slot.key, quantity: slot.quantity === 'count' ? 1 : null };
    onChange(slot.max === 1 ? [p] : [...picks, p]);
  };
  const setQty = (i: number, v: string) => onChange(picks.map((p, j) => (j === i ? { ...p, quantity: v === '' ? null : Number(v) } : p)));

  return (
    <div className={`slot-box ${open ? 'open' : ''}`}>
      <div className="slot-head">
        <b>{slot.label}</b>
        <small>{slot.max === 1 ? 'Pick one' : `${picks.length}/${slot.max}`}{slot.hint ? ` · ${slot.hint}` : ''}</small>
        {!open && <button type="button" className="btn-ghost sm" onClick={onOpen}><Plus className="i sm" /> {picks.length ? 'Change' : 'Add'}</button>}
      </div>
      <div className="picked">
        {picks.length === 0 ? <small className="muted">Nothing picked</small> : picks.map((p, i) => (
          <span key={`${p.name}-${i}`} className="pick">
            {slot.ordered && <b>{i + 1}</b>}{p.name}
            {slot.quantity && (
              <input type="number" min={slot.quantity === 'count' ? 1 : 0.01} max={1000000} step={slot.quantity === 'count' ? 1 : 0.01}
                value={p.quantity ?? ''} placeholder={slot.quantity === 'per_min' ? '/min' : 'qty'}
                aria-label={`${p.name} ${slot.quantity === 'per_min' ? 'per minute' : 'quantity'}`} onChange={(e) => setQty(i, e.target.value)} />
            )}
            {slot.quantity === 'per_min' && <small className="muted">/min</small>}
            <button type="button" aria-label={`Remove ${p.name}`} onClick={() => onChange(picks.filter((_, j) => j !== i))}><X className="i tiny" /></button>
          </span>
        ))}
      </div>
      {open && (
        <>
          {fitting.length > 1 && (
            <div className="toolbar2 cat-chips" style={{ margin: 0 }}>
              <button type="button" className={`chip ${cat === '' ? 'active' : ''}`} onClick={() => setCat('')}>All</button>
              {fitting.map((c) => (
                <button type="button" key={c.id} className={`chip ${cat === c.name ? 'active' : ''}`} onClick={() => setCat(c.name)}>
                  {c.name}<small>{c.count}</small>
                </button>
              ))}
            </div>
          )}
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${slot.label.toLowerCase()}`}
            aria-label={`Search items for ${slot.label}`} style={{ maxWidth: 320 }} />
          {items.isLoading ? <small className="muted">Loading items…</small> : items.error ? <ErrorState error={items.error} /> : (
            <div className="pick-list">
              {items.data?.data.length === 0 && <small className="muted">No items match.</small>}
              {items.data?.data.map((it) => (
                <button type="button" key={it.id} className="chip" disabled={(full && slot.max !== 1) || picks.some((p) => p.name === it.name)} onClick={() => add(it.name)}>
                  <Plus className="i tiny" /> {it.name}
                </button>
              ))}
            </div>
          )}
          {(items.data?.total ?? 0) > 60 && <small className="muted">Showing 60 of {items.data!.total}. Search or pick a category to narrow it.</small>}
        </>
      )}
    </div>
  );
}

function BuildForm({ initial, initialGame, onDone }: { initial?: Build; initialGame?: string; onDone: () => void }) {
  const qc = useQueryClient();
  const games = useGames();
  const buildable = (games.data?.data || []).filter((g) => g.build_template);
  const [gameSlug, setGameSlug] = useState(initial?.game.slug || initialGame || 'league-of-legends');
  const game = buildable.find((g) => g.slug === gameSlug);
  const t = game?.build_template ?? null;
  const hasChars = !!(t?.character && game?.capabilities.characters);
  const chars = useCharacters(hasChars ? gameSlug : '');
  const [title, setTitle] = useState(initial?.title || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [videoUrl, setVideoUrl] = useState(initial?.video?.url || '');
  const [character, setCharacter] = useState(initial?.character || '');
  const [picks, setPicks] = useState<Pick[]>(initial?.items.map((i) => ({ name: i.name, slot: i.slot, quantity: i.quantity })) || []);
  const [openSlot, setOpenSlot] = useState<string | null>(null);
  const [keptPhotos, setKeptPhotos] = useState<BuildPhoto[]>(initial?.photos || []);
  const [newPhotos, setNewPhotos] = useState<{ file: File; preview: string }[]>([]);
  const [photoNote, setPhotoNote] = useState('');
  // Set once the build exists, so retrying after a failed photo upload doesn't create it twice.
  const [savedId, setSavedId] = useState<string | null>(initial?.id || null);
  const save = useMutation({
    mutationFn: async (body: BuildInput) => {
      let id = savedId;
      if (id) await api<Build>(`/builds/${id}`, { method: 'PATCH', json: body });
      else {
        id = (await api<Build>('/builds', { method: 'POST', json: { ...body, game: gameSlug } })).id;
        setSavedId(id);
      }
      for (const p of initial?.photos || []) {
        if (!keptPhotos.some((k) => k.id === p.id)) await api(`/builds/${id}/photos/${p.id}`, { method: 'DELETE' });
      }
      const pending = [...newPhotos];
      for (let i = 0; i < pending.length; i++) {
        setPhotoNote(`Uploading photo ${i + 1} of ${pending.length}…`);
        const fd = new FormData();
        fd.append('photo', await shrinkPhoto(pending[i].file), 'photo.jpg');
        const b = await api<Build>(`/builds/${id}/photos`, { method: 'POST', body: fd });
        setKeptPhotos(b.photos);
        setNewPhotos((cur) => cur.filter((x) => x !== pending[i]));
      }
      setPhotoNote('');
    },
    onError: () => setPhotoNote(''),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-builds'] });
      qc.invalidateQueries({ queryKey: ['builds'] });
      onDone();
    },
  });
  const noun = t?.noun || 'build';
  const current = openSlot ?? t?.slots[0]?.key ?? null;

  return (
    <Panel title={initial ? `Edit “${initial.title}”` : `New ${noun}`} action={<button className="iconbtn" aria-label="Close" onClick={onDone}><X className="i" /></button>}>
      <form
        className="form pad"
        onSubmit={(e) => {
          e.preventDefault();
          const body: BuildInput = { title, description: description || null, video_url: videoUrl.trim(), items: picks.map((p) => ({ name: p.name, slot: p.slot, quantity: p.quantity })) };
          if (!initial) body.character = hasChars ? character || null : null;
          save.mutate(body);
        }}
      >
        <div className="row">
          <label><span>Title</span><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} required /></label>
          <label>
            <span>Game</span>
            <select value={gameSlug} disabled={!!initial} onChange={(e) => { setGameSlug(e.target.value); setPicks([]); setCharacter(''); setOpenSlot(null); }}>
              {buildable.length === 0 && <option value={gameSlug}>{initial?.game.name || 'Loading…'}</option>}
              {buildable.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
            </select>
          </label>
          {hasChars && (
            <label>
              <span>{t!.character}</span>
              <select value={character} onChange={(e) => setCharacter(e.target.value)} disabled={!!initial}>
                <option value="">Any</option>
                {chars.data?.data.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </label>
          )}
        </div>
        <label><span>Notes</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000}
          placeholder={t?.kind === 'Factory setup' ? 'Layout, ratios, which recipes you used…' : 'When to use it, what it is good against…'} /></label>
        <label>
          <span>How-to video (optional)</span>
          <input className="input" type="url" inputMode="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} maxLength={300}
            placeholder="Paste a YouTube, Twitch or Vimeo link" aria-describedby="video-help" />
          <small id="video-help" className="muted" style={{ display: 'block', marginTop: 6, fontSize: 12.5 }}>
            Show players how to do it. Upload your video to YouTube (unlisted works), Twitch or Vimeo and paste the link. Add ?t=90 to start at 1:30.
          </small>
        </label>
        <div>
          <span className="muted" style={{ fontSize: 13 }}>Photos (optional, up to {MAX_PHOTOS}). Screenshots of your build, base or factory. JPEG, PNG or WebP.</span>
          <div className="photo-picker">
            {keptPhotos.map((p) => (
              <figure key={p.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl(p.url)} alt="" />
                <button type="button" aria-label="Remove photo" onClick={() => setKeptPhotos(keptPhotos.filter((x) => x.id !== p.id))}><X className="i tiny" /></button>
              </figure>
            ))}
            {newPhotos.map((p) => (
              <figure key={p.preview} className="pending">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview} alt="" />
                <button type="button" aria-label="Remove photo" onClick={() => { URL.revokeObjectURL(p.preview); setNewPhotos(newPhotos.filter((x) => x !== p)); }}><X className="i tiny" /></button>
              </figure>
            ))}
            {keptPhotos.length + newPhotos.length < MAX_PHOTOS && (
              <label className="photo-add">
                <ImagePlus className="i" />
                <span>Add photos</span>
                <input type="file" accept={PHOTO_TYPES} multiple hidden onChange={(e) => {
                  const room = MAX_PHOTOS - keptPhotos.length - newPhotos.length;
                  const files = Array.from(e.target.files || []);
                  const ok = files.filter((f) => PHOTO_TYPES.split(',').includes(f.type) && f.size <= MAX_UPLOAD_BYTES).slice(0, room);
                  setPhotoNote(ok.length < files.length ? `Skipped ${files.length - ok.length} file(s): photos must be JPEG, PNG or WebP, at most 8 MB, and ${MAX_PHOTOS} per build.` : '');
                  setNewPhotos([...newPhotos, ...ok.map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
                  e.target.value = '';
                }} />
              </label>
            )}
          </div>
          {photoNote && <small className="muted" role="status" style={{ display: 'block', marginTop: 6 }}>{photoNote}</small>}
        </div>
        {t ? (
          <div className="stack" style={{ gap: 10 }}>
            <span className="muted" style={{ fontSize: 13 }}>{t.kind}. Pick items for each part; items come from the Item Explorer data.</span>
            {t.slots.map((slot) => (
              <SlotEditor key={`${gameSlug}-${slot.key}`} game={gameSlug} slot={slot} open={current === slot.key} onOpen={() => setOpenSlot(slot.key)}
                picks={picks.filter((p) => p.slot === slot.key)}
                onChange={(next) => setPicks([...picks.filter((p) => p.slot !== slot.key), ...next])} />
            ))}
          </div>
        ) : games.isLoading ? <Skeleton rows={2} /> : <Note>This game does not support builds yet.</Note>}
        {save.error && <ErrorState error={save.error} />}
        <div className="page-actions">
          <button className="btn-primary" disabled={save.isPending || !title.trim() || !t}>{save.isPending ? 'Saving…' : initial ? 'Save new version' : `Create ${noun}`}</button>
          <button type="button" className="btn-ghost" onClick={onDone}>Cancel</button>
        </div>
      </form>
    </Panel>
  );
}

function BuildLab() {
  const { signedIn, ready } = useAuth();
  const params = useSearchParams();
  const qc = useQueryClient();
  const mine = useMyBuilds(signedIn);
  const [editing, setEditing] = useState<Build | 'new' | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['my-builds'] });
    qc.invalidateQueries({ queryKey: ['builds'] });
    qc.invalidateQueries({ queryKey: ['build'] });
  };
  const act = useMutation({
    mutationFn: ({ id, op, pub }: { id: string; op: 'publish' | 'duplicate' | 'delete'; pub?: boolean }) =>
      op === 'delete' ? api(`/builds/${id}`, { method: 'DELETE' })
        : op === 'publish' ? api(`/builds/${id}/publish`, { method: 'POST', json: { public: pub } })
          : api(`/builds/${id}/duplicate`, { method: 'POST' }),
    onSuccess: refresh,
  });

  const newGame = params.get('new');
  const [handledNew, setHandledNew] = useState<string | null>(null);
  if (newGame && signedIn && handledNew !== newGame) {
    setHandledNew(newGame);
    setEditing('new');
  }

  const editId = params.get('edit');
  const [handledEdit, setHandledEdit] = useState<string | null>(null);
  if (editId && mine.data && handledEdit !== editId) {
    setHandledEdit(editId);
    const b = mine.data.data.find((x) => x.id === editId);
    if (b) setEditing(b);
  }

  if (!ready) return <Skeleton />;
  if (!signedIn) return (<><PageHeader title="Build Lab" /><SignInPrompt what="create and save builds" /></>);

  const list = mine.data?.data || [];
  const cmp = list.filter((b) => compare.includes(b.id));

  return (
    <>
      <PageHeader title="Build Lab" sub="Builds, loadouts and setups for every game. They are private until you publish them to the Game Hub. Every save keeps a version.">
        <button className="btn-primary" onClick={() => setEditing('new')}><Plus className="i sm" /> New build</button>
      </PageHeader>
      {list.some((b) => b.is_stale) && <Note tone="warn">Some builds were saved on an older patch. Open them to re-check their items.</Note>}
      {editing && <div style={{ marginBottom: 18 }}><BuildForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? undefined : editing} initialGame={newGame || undefined} onDone={() => setEditing(null)} /></div>}
      {act.error && <ErrorState error={act.error} />}

      {cmp.length === 2 && (
        <Panel title="Compare" icon={<Scale className="i" />} action={<button className="btn-ghost sm" onClick={() => setCompare([])}>Clear</button>}>
          <div className="pad grid2">
            {cmp.map((b) => (
              <div key={b.id}>
                <b>{b.title}</b>
                <small className="muted" style={{ display: 'block', margin: '2px 0 8px' }}>{b.game.name}</small>
                <BuildItems b={b} />
              </div>
            ))}
          </div>
          <p className="muted pad">Stat and damage comparisons come with the simulator in phase P5.</p>
        </Panel>
      )}

      {mine.isLoading ? <Skeleton rows={4} /> : mine.error ? <ErrorState error={mine.error} retry={mine.refetch} /> :
        list.length === 0 ? <Empty title="No builds yet" action={<button className="btn-primary" onClick={() => setEditing('new')}>Create your first build</button>} /> : (
          <div className="grid3" style={{ marginTop: 18 }}>
            {list.map((b) => (
              <BuildCard key={b.id} b={b}>
                <button className="btn-ghost sm" onClick={() => setEditing(b)}><Pencil className="i sm" /> Edit</button>
                <button className="btn-ghost sm" disabled={act.isPending} onClick={() => act.mutate({ id: b.id, op: 'duplicate' })}><Copy className="i sm" /> Duplicate</button>
                <button className="btn-ghost sm" disabled={act.isPending} onClick={() => act.mutate({ id: b.id, op: 'publish', pub: b.visibility !== 'public' })}>
                  {b.visibility === 'public' ? <><Lock className="i sm" /> Make private</> : <><Globe className="i sm" /> Publish</>}
                </button>
                <label className="btn-ghost sm check-row">
                  <input type="checkbox" checked={compare.includes(b.id)} disabled={!compare.includes(b.id) && compare.length >= 2}
                    onChange={(e) => setCompare(e.target.checked ? [...compare, b.id] : compare.filter((x) => x !== b.id))} /> Compare
                </label>
                <button className="btn-ghost sm" disabled title="Re-optimize arrives with the optimizer (phase P5)"><Wand2 className="i sm" /> Re-optimize</button>
                <button className="btn-ghost sm btn-danger" disabled={act.isPending} onClick={() => { if (confirm(`Delete “${b.title}”? This can't be undone.`)) act.mutate({ id: b.id, op: 'delete' }); }}>
                  <Trash2 className="i sm" /> Delete
                </button>
              </BuildCard>
            ))}
          </div>
        )}
    </>
  );
}

export default function MyBuildsPage() {
  return <Suspense fallback={<Skeleton />}><BuildLab /></Suspense>;
}
