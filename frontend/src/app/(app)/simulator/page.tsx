'use client';

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FlaskConical } from 'lucide-react';
import { Note, PageHeader, Panel, SampleBanner } from '@/components/ui';
import { SAMPLE_SIMULATION as S } from '@/lib/fixtures';
import { useAuth } from '@/lib/auth';
import { useMyBuilds } from '@/lib/queries';

export default function SimulatorPage() {
  const { signedIn } = useAuth();
  const mine = useMyBuilds(signedIn);
  const builds = mine.data?.data || [];

  return (
    <>
      <PageHeader title="Simulator" sub="Compare two builds under the same conditions and see how the numbers were produced." />
      <div className="grid2">
        <Panel title="Setup" icon={<FlaskConical className="i" />}>
          <form className="form pad" onSubmit={(e) => e.preventDefault()}>
            <div className="row">
              <label><span>Build A</span><select>{builds.length === 0 ? <option>No saved builds</option> : builds.map((b) => <option key={b.id}>{b.title}</option>)}</select></label>
              <label><span>Build B</span><select>{builds.length === 0 ? <option>No saved builds</option> : builds.map((b) => <option key={b.id}>{b.title}</option>)}</select></label>
            </div>
            <div className="row">
              <label><span>Target armor</span><input className="input" type="number" defaultValue={80} min={0} /></label>
              <label><span>Duration (seconds)</span><input className="input" type="number" defaultValue={6} min={1} max={60} /></label>
            </div>
            <button className="btn-primary" disabled title="The simulator engine arrives in phase P5">Run simulation</button>
            <small className="muted">Runs as a background job with progress and cancel once the engine is connected (phase P5).</small>
          </form>
        </Panel>
        <Panel title="Results">
          <div className="pad">
            <SampleBanner>Example chart only. These are not real simulation results.</SampleBanner>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={S.series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#164B80" strokeDasharray="3 3" />
                  <XAxis dataKey="t" stroke="#94B8D8" tickFormatter={(t) => `${t}s`} />
                  <YAxis stroke="#94B8D8" />
                  <Tooltip contentStyle={{ background: '#0A203B', border: '1px solid #164B80', color: '#F1F5FF' }} />
                  <Legend />
                  <Line type="monotone" dataKey="a" name="Build A (sample)" stroke="#00D9FF" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="b" name="Build B (sample)" stroke="#8b5cff" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <table className="table">
              <thead><tr><th>Metric</th><th>A</th><th>B</th></tr></thead>
              <tbody>{S.metrics.map((m) => <tr key={m.name}><td>{m.name}</td><td>{m.a}</td><td>{m.b}</td></tr>)}</tbody>
            </table>
            <p className="prov">Result type: {S.result_type} · Engine {S.engine_version} · Conditions: armor {S.conditions.target_armor}, {S.conditions.duration_s}s</p>
          </div>
        </Panel>
      </div>
      <Note>Every real result will record its inputs, engine version, assumptions and whether it is estimated, calculated or game-tested.</Note>
    </>
  );
}
