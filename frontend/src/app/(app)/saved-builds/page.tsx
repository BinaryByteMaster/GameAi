'use client';

import Link from 'next/link';
import { useState } from 'react';
import BuildCard from '@/components/BuildCard';
import SaveButton from '@/components/SaveButton';
import { Empty, ErrorState, PageHeader, Pager, SignInPrompt, Skeleton } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useSavedBuilds } from '@/lib/queries';

export default function SavedBuildsPage() {
  const { signedIn, ready } = useAuth();
  const [page, setPage] = useState(1);
  const saved = useSavedBuilds(signedIn, page);

  if (!ready) return <Skeleton rows={3} />;
  if (!signedIn) return <SignInPrompt what="see the builds you saved" />;

  return (
    <>
      <PageHeader title="Saved Builds" sub="Builds you bookmarked from other players. Your own builds live in Build Lab." />
      {saved.isLoading ? <Skeleton rows={4} /> : saved.error ? <ErrorState error={saved.error} retry={saved.refetch} /> :
        saved.data!.data.length === 0 ? (
          <Empty title="No saved builds yet" action={<Link className="btn-primary" href="/builds">Explore builds</Link>}>
            Press Save on any build you like and it will show up here.
          </Empty>
        ) : (
          <>
            <div className="grid3">
              {saved.data!.data.map((b) => (
                <BuildCard key={b.id} b={b}><SaveButton b={b} small /></BuildCard>
              ))}
            </div>
            <Pager page={page} perPage={12} total={saved.data!.total} onPage={setPage} />
          </>
        )}
    </>
  );
}
