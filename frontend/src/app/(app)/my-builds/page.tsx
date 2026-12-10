'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Globe, Lock, Pencil, Plus, Scale, Trash2, Wand2 } from 'lucide-react';
import BuildCard from '@/components/BuildCard';
import BuildForm from '@/components/BuildForm';
import { Empty, ErrorState, Note, PageHeader, Panel, SignInPrompt, Skeleton } from '@/components/ui';
import BuildItems from '@/components/BuildItems';
import { api, type Build } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useMyBuilds } from '@/lib/queries';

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
