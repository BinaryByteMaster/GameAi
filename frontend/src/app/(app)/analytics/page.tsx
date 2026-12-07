'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import { Empty, ErrorState, PageHeader, Panel, SampleBadge, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { usePatches } from '@/lib/queries';

export default function AnalyticsPage() {
  const a = useQuery({ queryKey: ['analytics'], queryFn: () => api<{ available: boolean; reason?: string }>('/analytics') });
  const patches = usePatches('league-of-legends');

  return (
    <>
      <PageHeader title="Meta Analyzer" sub="Patch trends and item usage. Win and pick rates appear only when a licensed match-data source is connected, always with sample sizes." />
      <div className="grid2">
        <Panel title="Win and pick rates" icon={<BarChart3 className="i" />}>
          <div className="pad">
            {a.isLoading ? <Skeleton /> : a.error ? <ErrorState error={a.error} retry={a.refetch} /> : !a.data!.available ? (
              <Empty title="No match data yet">{a.data!.reason} We don&apos;t show made-up rates.</Empty>
            ) : null}
          </div>
        </Panel>
        <Panel title="Patch history">
          <div className="pad">
            {patches.isLoading ? <Skeleton /> : patches.error ? <ErrorState error={patches.error} /> : (
              <table className="table">
                <thead><tr><th>Patch</th><th>Recorded changes</th><th></th></tr></thead>
                <tbody>{patches.data!.data.map((p) => (
                  <tr key={p.version}><td>{p.version}</td><td>{p.changes}</td><td>{p.verification_status === 'sample' && <SampleBadge />}</td></tr>
                ))}</tbody>
              </table>
            )}
            <p className="muted" style={{ marginTop: 10 }}>Item and champion changes between patches are detected by the data collector (phase P3). <Link className="link2" href="/games/league-of-legends/items">Browse items</Link></p>
          </div>
        </Panel>
      </div>
    </>
  );
}
