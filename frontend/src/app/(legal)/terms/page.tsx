import type { Metadata } from 'next';
import Link from 'next/link';
import { Contact, Fill, LEGAL } from '@/lib/legal';

export const metadata: Metadata = { title: 'Terms of Service' };

export default function TermsPage() {
  return (
    <article>
      <h1>Terms of Service</h1>
      <p className="lg-date">Effective {LEGAL.effectiveDate}</p>

      <p>
        These terms apply when you use GameAkashic AI, which is run by <Fill value={LEGAL.operator} label="operator name" />.
        By creating an account or using the service, you agree to them. If you don&rsquo;t agree, please don&rsquo;t use the service.
        Our <Link href="/privacy">Privacy Policy</Link> explains how we handle your data.
      </p>

      <h2>1. Who can use it</h2>
      <p>You must be at least 13 years old. If you are under the age of adulthood where you live, you need a parent or guardian&rsquo;s permission.</p>

      <h2>2. Your account</h2>
      <ul>
        <li>Give accurate information when you sign up, including your birthday, which can&rsquo;t be changed later.</li>
        <li>Keep your password and the accounts you sign in with safe. You are responsible for what happens in your account.</li>
        <li>You can delete your account at any time. See <Link href="/data-deletion">Data deletion</Link>.</li>
      </ul>

      <h2>3. What the service gives you</h2>
      <p>
        GameAkashic AI helps you look up game data, create and compare builds, read guides and ask questions about games.
        Some features are still being built. Game data marked &ldquo;sample&rdquo; is placeholder data, not real game statistics.
        Ask AI does not use an outside AI model yet, and its answers are labeled &ldquo;Mock answer&rdquo;.
      </p>
      <p>
        Answers, calculations and recommendations can be wrong or out of date, especially after a game patch. Use your own
        judgement; they are not professional advice.
      </p>

      <h2>4. Plans</h2>
      <p>
        The Free plan is the only plan available now. Standard and Plus are shown as coming later, and we don&rsquo;t take any
        payments. Before any paid plan launches, we will publish its price and terms.
      </p>

      <h2>5. Your content</h2>
      <ul>
        <li>You keep ownership of the builds, notes, reviews and messages you create.</li>
        <li>When you make a build public, you allow us to show it, and your display name, to other users, and you allow other users to view, rate and copy it within the service. You can make it private again or delete it at any time; copies other users already made stay with them.</li>
        <li>Only post content you have the right to share. Don&rsquo;t post anything illegal, hateful, harassing or sexually explicit, or anyone else&rsquo;s personal information.</li>
      </ul>

      <h2>6. Acceptable use</h2>
      <p>Don&rsquo;t:</p>
      <ul>
        <li>try to access other people&rsquo;s accounts or private data, or get around our security or usage limits;</li>
        <li>overload, scrape or attack the service, or use it to send spam or malware;</li>
        <li>use the service to cheat in games or break a game&rsquo;s own rules;</li>
        <li>pretend to be someone else.</li>
      </ul>
      <p>We may remove content or suspend accounts that break these terms.</p>

      <h2>7. Games and trademarks</h2>
      <p>
        GameAkashic AI is an independent fan project. It was created under Riot Games&rsquo; &ldquo;Legal Jibber Jabber&rdquo; policy using
        assets owned by Riot Games. Riot Games does not endorse or sponsor this project. It isn&rsquo;t endorsed by Riot Games and doesn&rsquo;t reflect the views or opinions
        of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated
        properties are trademarks or registered trademarks of Riot Games, Inc. This is not an official Minecraft website, and it is not approved by or
        associated with Mojang or Microsoft. Other game names and trademarks belong to their owners
        and are used only to refer to their games.
      </p>

      <h2>8. Changes and ending the service</h2>
      <p>
        We may change or stop features. If we change these terms, we will post the new version here and update the date above.
        You can stop using the service and delete your account whenever you like.
      </p>

      <h2>9. Disclaimers and liability</h2>
      <p>
        The service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any kind, to the extent the law allows.
        To the extent the law allows, we are not liable for indirect or consequential losses, or for lost game progress, rankings
        or in-game items. Nothing in these terms limits rights you have under consumer law that can&rsquo;t be excluded.
      </p>

      <h2>10. Governing law</h2>
      <p>These terms are governed by the laws of <Fill value={LEGAL.jurisdiction} label="country or state" />.</p>

      <h2>11. Contact</h2>
      <p>Questions about these terms: <Contact />.</p>
    </article>
  );
}
