'use client';

import { useSearchParams } from 'next/navigation';
import { Contact } from '@/lib/legal';

// Shown after the Settings "Delete account" button finishes.
export default function DeletedNotice() {
  const d = useSearchParams().get('deleted');
  if (d !== 'all' && d !== 'data') return null;
  return (
    <div className="lg-note" role="status">
      <p><strong>Your account has been deleted.</strong> {d === 'all'
        ? 'Your data and your sign-in record are gone.'
        : <>Your data is gone, but your sign-in record couldn&rsquo;t be removed automatically. To remove it too, email <Contact /> from your account&rsquo;s email address.</>}</p>
    </div>
  );
}
