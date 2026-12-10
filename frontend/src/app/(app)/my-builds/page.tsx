'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Globe, Lock, Pencil, Plus, Scale, Trash2, Wand2, X } from 'lucide-react';
import BuildCard from '@/components/BuildCard';
import { Empty, ErrorState, Note, PageHeader, Panel, SignInPrompt, Skeleton } from '@/components/ui';
import { api, type Build, type BuildInput } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCharacters, useItems, useMyBuilds } from '@/lib/queries';

const GAME = 'league-of-legends';

function BuildForm({ initial, onDone }: { initial?: Build; onDone: () => void }) {
  const qc = useQueryClient();
  const chars = useCharacters(GAME);
  const [pickQ, setPickQ] = useState('');
  // Legendary items by default; a search looks through every shop item.
  const items = useItems(GAME, { q: pickQ, section: 'Shop items', category: pickQ ? '' : 'Legendary', perPage: 40 });
  const [title, setTitle] = useState(initial?.title || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [character, setCharacter] = useState(initial?.character || '');
  const [picked, setPicked] = useState<string[]>(initial?.items.map((i) => i.name) || []);
  const save = useMutation({
    mutationFn: (body: BuildInput) =>
      initial ? api<Build>(`/builds/${initial.id}`, { method: 'PATCH', json: body }) : api<Build>('/builds', { method: 'POST', json: { ...body, game: GAME } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-builds'] });
      qc.invalidateQueries({ queryKey: ['builds'] });
      onDone();
    },
  });

  return (
    <Panel title={initial ? `Edit “${initial.title}”` : 'New build'} action={<button className="iconbtn" aria-label="Close" onClick={onDone}><X className="i" /></button>}>
      <form
        className="form pad"
        onSubmit={(e) => {
          e.preventDefault();
          const body: BuildInput = { title, description: description || null, items: picked };
          if (!initial) body.character = character || null;
          save.mutate(body);
        }}
      >
        <div className="row">
          <label><span>Title</span><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} required /></label>
          <label><span>Game</span><select disabled value={GAME}><option value={GAME}>League of Legends</option></select></label>
          <label>
            <span>Character</span>
            <select value={character} onChange={(e) => setCharacter(e.target.value)} disabled={!!initial}>
              <option value="">Any</option>
              {chars.data?.data.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
          </label>
        </div>
        <label><span>Notes</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} /></label>
        <div>
          <span className="muted" style={{ fontSize: 13 }}>Items in order ({picked.length}/6). Click to add, click a chosen item to remove it.</span>
          <div className="items-row" style={{ margin: '8px 0' }}>
            {picked.length === 0 ? <small className="muted">No items chosen</small> : picked.map((n, i) => (
              <button type="button" key={`${n}-${i}`} className="chip active" onClick={() => setPicked(picked.filter((_, j) => j !== i))}>{i + 1}. {n} <X className="i tiny" /></button>
            ))}
          </div>
          <input className="input" value={pickQ} onChange={(e) => setPickQ(e.target.value)} placeholder="Search items (showing Legendary)" aria-label="Search items to add" style={{ maxWidth: 320, marginBottom: 8 }} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {items.data?.data.map((it) => (
              <button type="button" key={it.id} className="chip" disabled={picked.length >= 6 || picked.includes(it.name)} onClick={() => setPicked([...picked, it.name])}>
                <Plus className="i tiny" /> {it.name}
              </button>
            ))}
          </div>
        </div>
        {save.error && <ErrorState error={save.error} />}
        <div className="page-actions">
          <button className="btn-primary" disabled={save.isPending || !title.trim()}>{save.isPending ? 'Saving…' : initial ? 'Save new version' : 'Create build'}</button>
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
      <PageHeader title="Build Lab" sub="Your builds. They are private until you publish them. Every save keeps an immutable version.">
        <button className="btn-primary" onClick={() => setEditing('new')}><Plus className="i sm" /> New build</button>
      </PageHeader>
      {list.some((b) => b.is_stale) && <Note tone="warn">Some builds were saved on an older patch. Open them to re-check items.</Note>}
      {editing && <div style={{ marginBottom: 18 }}><BuildForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} /></div>}
      {act.error && <ErrorState error={act.error} />}

      {cmp.length === 2 && (
        <Panel title="Compare" icon={<Scale className="i" />} action={<button className="btn-ghost sm" onClick={() => setCompare([])}>Clear</button>}>
          <div className="pad grid2">
            {cmp.map((b) => (
              <div key={b.id}>
                <b>{b.title}</b>
                <ol style={{ margin: '8px 0 0 18px' }}>{b.items.map((it) => <li key={it.position}>{it.name}</li>)}</ol>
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
