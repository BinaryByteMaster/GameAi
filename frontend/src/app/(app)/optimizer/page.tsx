'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Wand2 } from 'lucide-react';
import { ErrorState, Note, PageHeader, Panel, SampleBanner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { SAMPLE_OPTIMIZER_RESULT as R } from '@/lib/fixtures';
import { useCharacters } from '@/lib/queries';

export default function OptimizerPage() {
  const { signedIn } = useAuth();
  const chars = useCharacters('league-of-legends');
  const [form, setForm] = useState({ character: '', goal: 'damage', budget: 9500, armor: 80, maxItems: 3 });
  const run = useMutation({
    mutationFn: () => api('/optimizations', { method: 'POST', json: { game: 'league-of-legends', ...form } }),
  });

  return (
    <>
      <PageHeader title="Build Optimizer" sub="Pick a goal, a gold budget and constraints. The optimizer ranks legal item builds and shows the tradeoffs. Calculations are deterministic code, not AI guesses." />
      <div className="grid2">
        <Panel title="Your goal" icon={<Wand2 className="i" />}>
          <form className="form pad" onSubmit={(e) => { e.preventDefault(); run.mutate(); }}>
            <div className="row">
              <label><span>Game</span><select disabled><option>League of Legends</option></select></label>
              <label><span>Champion</span>
                <select value={form.character} onChange={(e) => setForm({ ...form, character: e.target.value })}>
                  <option value="">Choose…</option>
                  {chars.data?.data.map((c) => <option key={c.id}>{c.name}</option>)}
                </select>
              </label>
            </div>
            <div className="row">
              <label><span>Goal</span>
                <select value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })}>
                  <option value="damage">Most physical damage</option>
                  <option value="cost">Cheapest for a damage target</option>
                </select>
              </label>
              <label><span>Gold budget</span><input className="input" type="number" min={0} max={30000} value={form.budget} onChange={(e) => setForm({ ...form, budget: +e.target.value })} /></label>
            </div>
            <div className="row">
              <label><span>Target armor</span><input className="input" type="number" min={0} max={500} value={form.armor} onChange={(e) => setForm({ ...form, armor: +e.target.value })} /></label>
              <label><span>Number of items</span><input className="input" type="number" min={1} max={6} value={form.maxItems} onChange={(e) => setForm({ ...form, maxItems: +e.target.value })} /></label>
            </div>
            <button className="btn-primary" disabled={!signedIn || run.isPending}>{signedIn ? 'Optimize' : 'Sign in to optimize'}</button>
            {run.error && <ErrorState error={run.error} />}
          </form>
        </Panel>

        <Panel title="Ranked builds">
          <div className="pad">
            <SampleBanner>Example output so you can see the layout. The real optimizer (phase P5) replaces this with calculated results and job progress.</SampleBanner>
            <table className="table">
              <thead><tr><th>#</th><th>Items</th><th>Cost</th><th>Score</th></tr></thead>
              <tbody>{R.ranked.map((r) => (
                <tr key={r.rank}><td>{r.rank}</td><td>{r.items.join(', ')}<br /><small className="muted">{r.tradeoff}</small></td><td>{r.cost}</td><td>{r.score}</td></tr>
              ))}</tbody>
            </table>
            <p className="prov">Result type: {R.result_type} · Engine {R.engine_version} · Assumptions: {Object.entries(R.assumptions).map(([k, v]) => `${k.replace(/_/g, ' ')} ${v}`).join(', ')}</p>
            <div className="page-actions" style={{ marginTop: 12 }}>
              <button className="btn-ghost sm" disabled>Save as build</button>
              <button className="btn-ghost sm" disabled>Test in simulator</button>
            </div>
          </div>
        </Panel>
      </div>
      <Note>Supported now: legal item combinations, gold budget and physical damage against non-negative armor. Unsupported mechanics will be listed with each result instead of being guessed.</Note>
    </>
  );
}
