import { Suspense } from 'react';
import Shell from '@/components/Shell';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="state" role="status">Loading…</div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
