'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { ErrorState, Note, Panel, Skeleton } from '@/components/ui';
import PhotoPicker, { uploadPhotos, type PendingPhoto } from '@/components/PhotoPicker';
import { api, type Build, type BuildInput, type BuildPhoto, type BuildSlot } from '@/lib/api';
import { MAX_PHOTOS, MAX_VIDEO_SECONDS } from '@/lib/photos';
import { useCharacters, useGames, useItemCategories, useItems } from '@/lib/queries';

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

/** Create or edit a build: game, character, slots and items, notes, video and photos. */
export default function BuildForm({ initial, initialGame, onDone, onSaved }: {
  initial?: Build; initialGame?: string; onDone: () => void; /** Called instead of onDone after a save. */ onSaved?: (id: string) => void;
}) {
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
  const [newPhotos, setNewPhotos] = useState<PendingPhoto[]>([]);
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
      await uploadPhotos<Build>(`/builds/${id}/photos`, [...newPhotos], setPhotoNote, (b, p) => {
        setKeptPhotos(b.photos);
        setNewPhotos((cur) => cur.filter((x) => x !== p));
      });
      return id;
    },
    onError: () => setPhotoNote(''),
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ['my-builds'] });
      qc.invalidateQueries({ queryKey: ['builds'] });
      qc.invalidateQueries({ queryKey: ['build', id] });
      if (onSaved) onSaved(id);
      else onDone();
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
            For longer videos: put it on YouTube (unlisted works), Twitch or Vimeo and paste the link. Add ?t=90 to start at 1:30. A short clip can go in the box below instead.
          </small>
        </label>
        <PhotoPicker kept={keptPhotos} pending={newPhotos} max={MAX_PHOTOS} onKept={setKeptPhotos} onPending={setNewPhotos} note={photoNote} onNote={setPhotoNote}
          label={`Photos and video (optional): up to ${MAX_PHOTOS} screenshots of your build, base or loadout (JPEG, PNG or WebP), and one short clip (MP4, MOV or WebM, up to ${MAX_VIDEO_SECONDS} seconds and 30 MB).`} />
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

