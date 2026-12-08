import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Contact } from '@/lib/legal';
import DeletedNotice from './DeletedNotice';

export const metadata: Metadata = { title: 'Data deletion' };

export default function DataDeletionPage() {
  return (
    <article>
      <h1>Delete your data</h1>
      <p className="lg-date">How to delete your GameAkashic AI account and data</p>
      <Suspense><DeletedNotice /></Suspense>

      <div className="lg-note">
        <p><strong>Quickest way:</strong> sign in, open Settings and use &ldquo;Delete account&rdquo; at the bottom of the page.</p>
        <p><Link className="lg-btn" href="/settings#delete">Go to Delete account</Link></p>
      </div>

      <h2>Delete your account in the app</h2>
      <ol>
        <li>Sign in at <Link href="/login">the sign-in page</Link> with the same method you used before (email, Google, Discord or Facebook).</li>
        <li>Open <Link href="/settings#delete">Settings</Link> and scroll to <strong>Delete account</strong>.</li>
        <li>Type <strong>DELETE</strong> in the box and press <strong>Delete my account</strong>.</li>
      </ol>
      <p>
        To protect you, deletion only works within 10 minutes of signing in. If your sign-in is older, the app asks you to
        sign in again first, which confirms that it&rsquo;s really you.
      </p>

      <h2>What gets deleted</h2>
      <ul>
        <li>Your profile: display name, bio, picture, birthday, preferences and plan.</li>
        <li>All your builds, public and private, with their versions and the reviews on them.</li>
        <li>Reviews you wrote, builds you saved, your Ask AI chats and messages, and your notifications.</li>
        <li>Your sign-in record (email, and the link to your Google, Discord or Facebook account).</li>
      </ul>
      <p>Deletion happens straight away and can&rsquo;t be undone.</p>

      <h2>What may remain</h2>
      <ul>
        <li>Copies of your public builds that other players made stay in their accounts, with no link back to you.</li>
        <li>Your data can remain in our database provider&rsquo;s (Supabase) backups and sign-in logs until those expire under its own retention schedule.</li>
      </ul>

      <h2>If you can&rsquo;t sign in</h2>
      <p>
        Email <Contact /> from the email address on your account and ask us to delete it. We may ask you to confirm the request
        from that address before we delete anything.
      </p>

      <h2>Signed in with Facebook, Google or Discord?</h2>
      <p>
        You can also remove GameAkashic AI from that account&rsquo;s settings. For Facebook, go to Settings &amp; privacy, then Settings,
        then Apps and websites, and remove GameAkashic AI. This stops us receiving information from that provider, but it doesn&rsquo;t
        delete the data we already hold. To delete that too, follow the steps above.
      </p>
      <p>See our <Link href="/privacy">Privacy Policy</Link> for more about the data we keep.</p>
    </article>
  );
}
