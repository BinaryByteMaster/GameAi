'use client';

import Link from 'next/link';
import BuildCard from '@/components/BuildCard';
import { Empty, ErrorState, PageHeader, Panel, SignInPrompt, Skeleton } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useMyBuilds } from '@/lib/queries';

export default function ProfilePage() {
  const { ready, signedIn, me } = useAuth();
  const mine = useMyBuilds(signedIn);
  if (!ready) return <Skeleton />;
  if (!signedIn || !me) return (<><PageHeader title="Profile" /><SignInPrompt what="see your profile" /></>);
  const p = me.profile;
  const pub = mine.data?.data.filter((b) => b.visibility === 'public') || [];

  return (
    <>
      <PageHeader title={p.display_name} sub={p.bio || 'No bio yet.'}>
        <Link className="btn-ghost" href="/settings">Edit profile</Link>
      </PageHeader>
      <div className="grid2">
        <Panel title="Details">
          <div className="pad">
            <table className="table"><tbody>
              <tr><td>Email</td><td>{me.email || '—'}</td></tr>
              <tr><td>Profile</td><td>{p.is_public ? 'Public' : 'Private'}</td></tr>
              <tr><td>Member since</td><td>{new Date(p.created_at).toLocaleDateString()}</td></tr>
              <tr><td>Builds</td><td>{mine.data?.total ?? '…'} total, {pub.length} public</td></tr>
            </tbody></table>
          </div>
        </Panel>
        <Panel title="Public builds">
          <div className="pad stack">
            {mine.isLoading ? <Skeleton /> : mine.error ? <ErrorState error={mine.error} /> : pub.length === 0 ?
              <Empty title="No public builds" action={<Link className="btn-ghost" href="/my-builds">Open Build Lab</Link>} /> :
              pub.map((b) => <BuildCard key={b.id} b={b} />)}
          </div>
        </Panel>
      </div>
    </>
  );
}
