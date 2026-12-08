import type { Metadata } from 'next';
import Link from 'next/link';
import { Contact, Fill, LEGAL } from '@/lib/legal';

export const metadata: Metadata = { title: 'Privacy Policy' };

export default function PrivacyPage() {
  return (
    <article>
      <h1>Privacy Policy</h1>
      <p className="lg-date">Effective {LEGAL.effectiveDate}</p>

      <p>
        This policy explains what GameAkashic AI (&ldquo;we&rdquo;, &ldquo;the service&rdquo;) collects, why, where it is stored,
        and how you can see or delete it. GameAkashic AI is run by <Fill value={LEGAL.operator} label="operator name" />.
        Questions or requests: <Contact />.
      </p>

      <h2>1. What we collect</h2>
      <h3>When you create an account or sign in</h3>
      <ul>
        <li><strong>Email and password sign-up:</strong> your email address, the gamer tag you choose, your birthday and, only if you pick one, your gender. Your password is handled by our authentication provider (Supabase Auth), which stores it hashed; we never see it.</li>
        <li><strong>Google, Discord or Facebook sign-in:</strong> if you choose one of these, that provider shares your basic profile with us: your name, email address, profile picture and an account identifier from that provider. We ask for no other permissions (no friends list, posts or contacts).</li>
      </ul>
      <h3>When you use the service</h3>
      <ul>
        <li><strong>Profile:</strong> display name, optional bio and picture, whether your profile is public, preferences such as your default game, date of birth and plan.</li>
        <li><strong>Your content:</strong> builds you create (items, notes and assumptions), reviews you write, builds you save, and your questions and the answers in Ask AI chats.</li>
        <li><strong>Notifications</strong> we create for you, such as patch updates that affect your builds.</li>
        <li><strong>Sign-in records:</strong> our authentication provider records sign-in events, including the time and the IP address used.</li>
        <li><strong>Our server logs</strong> record each request&rsquo;s method, route, status code and duration with a random request id. They do not contain your IP address, email or user id.</li>
      </ul>
      <h3>In your browser</h3>
      <p>
        We store your sign-in session and a few display settings (for example whether the sidebar is hidden) in your browser&rsquo;s local storage.
        We do not use advertising or analytics cookies, and the site loads no third-party tracking scripts.
      </p>

      <h2>2. How we use it</h2>
      <ul>
        <li>To create your account, sign you in and keep your session secure.</li>
        <li>To show and save your profile, builds, saved builds, chats and notifications.</li>
        <li>To show your public builds and display name to other players, only when you choose to make them public.</li>
        <li>To check that users are at least 13 years old.</li>
        <li>To find and fix problems and protect the service from abuse.</li>
      </ul>
      <p>We do not sell your personal information and we do not use it for advertising.</p>

      <h2>3. AI processing</h2>
      <p>
        Ask AI does not use an outside AI model yet. Answers are produced by a test (&ldquo;mock&rdquo;) responder running on our own
        server, and they are labeled &ldquo;Mock answer&rdquo;. Your chat messages are stored in our database so you can see your history,
        and they are not sent to any AI company. Before we connect a hosted AI provider, we will update this policy to name it
        and explain what it receives (your message and the game and patch you picked).
      </p>

      <h2>4. Where your data is stored and who processes it</h2>
      <table>
        <thead><tr><th>Service</th><th>What it does</th><th>Data it handles</th></tr></thead>
        <tbody>
          <tr><td>Supabase (database and authentication)</td><td>Stores accounts and all app data. Our project is in the Asia-Pacific (Singapore) region.</td><td>Everything in section 1 except browser storage</td></tr>
          <tr><td>Google, Discord, Facebook (Meta)</td><td>Sign-in, only if you choose that provider</td><td>Your sign-in with them, and the profile they share with us</td></tr>
          <tr><td>Website and API hosting</td><td><Fill value={LEGAL.hosting} label="hosting provider" /></td><td>Requests to the site, and server logs as described above</td></tr>
        </tbody>
      </table>
      <p>
        These services may process data in countries other than yours. We share data with them only to run the service, and we
        may disclose it if the law requires us to.
      </p>

      <h2>5. How long we keep it</h2>
      <ul>
        <li>Your account and content are kept until you delete them or delete your account.</li>
        <li>When you delete your account, your profile, builds (including public ones), reviews, saved builds, chats and notifications are deleted from our database straight away, together with your sign-in record. Copies of your public builds that other players made stay in their accounts, without any link back to you.</li>
        <li>Deleted data can remain in our database provider&rsquo;s backups and sign-in logs until those expire under Supabase&rsquo;s own retention schedule.</li>
      </ul>

      <h2>6. Your choices and rights</h2>
      <ul>
        <li><strong>See and correct:</strong> your profile and settings are in <Link href="/settings">Settings</Link>; your builds, saved builds and chats are on their own pages.</li>
        <li><strong>Delete:</strong> delete single builds or chats at any time, or your whole account. See <Link href="/data-deletion">Data deletion</Link>.</li>
        <li><strong>Copy of your data:</strong> there is no export button yet. Email <Contact /> and we will send you a copy.</li>
        <li><strong>Sign-in providers:</strong> you can also remove GameAkashic AI from your Google, Discord or Facebook account settings at any time.</li>
      </ul>
      <p>
        Depending on where you live, you may have further rights, such as to object to or restrict processing or to complain to a
        data protection authority. Contact us at <Contact /> to use any of them.
      </p>

      <h2>7. Children</h2>
      <p>You must be at least 13 to create an account. We ask for your birthday at sign-up and refuse accounts for anyone younger.</p>

      <h2>8. Security</h2>
      <p>
        Every request is checked against your sign-in token, and the database only lets each user read and change their own
        private data. No system is perfectly secure, so we cannot promise that data will never be exposed.
      </p>

      <h2>9. Changes</h2>
      <p>If we change this policy, we will post the new version on this page and update the date above.</p>
    </article>
  );
}
