import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { usePageTitle } from '@/hooks/usePageTitle';
import { Logo } from '@/components/brand/Logo';
import { PRICES } from '@/lib/plan';

// Drafts. Have them reviewed before charging money; fill in the operator's
// details through env so they're never left as placeholders in a release.
const OPERATOR = import.meta.env.VITE_LEGAL_NAME || '[operator name]';
const CONTACT = import.meta.env.VITE_LEGAL_EMAIL || '[contact email]';
const JURISDICTION = import.meta.env.VITE_LEGAL_JURISDICTION || '[country or state]';
const UPDATED = 'November 19, 2026';

function LegalLayout({ title, children }: { title: string; children: React.ReactNode }) {
  usePageTitle(title);
  return (
    <div className="min-h-[100dvh] bg-bg-primary">
      <main className="mx-auto w-full max-w-[720px] px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-[max(3rem,env(safe-area-inset-top))] sm:pb-[max(3rem,env(safe-area-inset-bottom))]">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Link to="/" aria-label="ClockWise home">
            <Logo size="sm" />
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm text-text-sub hover:text-text-base"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </Link>
        </div>
        <h1 className="text-2xl font-semibold text-text-base">{title}</h1>
        <p className="mt-1 text-sm text-text-sub">Last updated {UPDATED}</p>
        <div className="legal mt-8 flex flex-col gap-4 text-sm leading-relaxed text-text-base">
          {children}
        </div>
        <LegalLinks className="mt-12" />
      </main>
    </div>
  );
}

const H = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mt-4 text-base font-semibold text-text-base">{children}</h2>
);

/** Links to the three policies; used in footers across the public pages. */
export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={className}>
      <ul className="flex flex-wrap items-center justify-center gap-x-4 text-sm text-text-sub">
        <li>
          <Link to="/terms" className="inline-flex min-h-11 items-center hover:text-text-base">
            Terms
          </Link>
        </li>
        <li>
          <Link to="/privacy" className="inline-flex min-h-11 items-center hover:text-text-base">
            Privacy
          </Link>
        </li>
        <li>
          <Link to="/refunds" className="inline-flex min-h-11 items-center hover:text-text-base">
            Refunds
          </Link>
        </li>
      </ul>
    </nav>
  );
}

export function TermsPage() {
  return (
    <LegalLayout title="Terms of Service">
      <p>
        These terms cover your use of ClockWise, a focus timer and time tracker run by {OPERATOR}{' '}
        (&ldquo;we&rdquo;). By creating an account you agree to them.
      </p>
      <H>Your account</H>
      <p>
        You need an account to use ClockWise. Keep your password private; you&rsquo;re responsible
        for what happens under your account. You must be old enough to agree to these terms where
        you live.
      </p>
      <H>Your data</H>
      <p>
        What you record in ClockWise is yours. You can export it at any time from Settings, and
        deleting your account deletes it. Our <Link to="/privacy">Privacy Policy</Link> explains how
        we handle it.
      </p>
      <H>Free and Pro plans</H>
      <p>
        ClockWise has a free plan and a paid Pro plan ({PRICES.yearly.label}, or{' '}
        {PRICES.lifetime.label} for lifetime access). Payments are handled by Lemon Squeezy, our
        reseller and merchant of record, under its own terms; it charges you, collects any sales tax
        or VAT, and issues your receipt. Subscriptions renew automatically until you cancel; you can
        cancel any time from the billing link in Settings, and Pro stays active until the end of the
        period you paid for. See our <Link to="/refunds">Refund Policy</Link>. If Pro ends, nothing
        you recorded is deleted; only the Pro features are locked again.
      </p>
      <H>Acceptable use</H>
      <p>
        Don&rsquo;t misuse the service: no attempts to break or overload it, access other
        people&rsquo;s data, or get around the plan limits.
      </p>
      <H>Changes and availability</H>
      <p>
        We work to keep ClockWise available and your data safe, but the service is provided
        &ldquo;as is&rdquo;, without warranties, and may change. If we make a material change to
        these terms or to Pro, we&rsquo;ll tell you in the app or by email before it takes effect.
        We may end the service with reasonable notice, and you&rsquo;ll be able to export your data
        first.
      </p>
      <H>Liability</H>
      <p>
        To the extent the law allows, our liability for any claim about the service is limited to
        what you paid us in the 12 months before the claim. Nothing here limits rights you have as a
        consumer that can&rsquo;t be limited by contract.
      </p>
      <H>Law and contact</H>
      <p>
        These terms are governed by the laws of {JURISDICTION}. Questions:{' '}
        <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
      </p>
    </LegalLayout>
  );
}

export function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy">
      <p>
        ClockWise collects only what it needs to run: your account and what you record in it. No
        ads, no selling of data, and no analytics or tracking scripts.
      </p>
      <H>What we store</H>
      <ul className="list-disc pl-5">
        <li>Your email address and a password hash (for signing in).</li>
        <li>What you create: projects, tasks, timer sessions and notes, templates and settings.</li>
        <li>
          If you buy Pro: your plan, its renewal date and a link to your billing portal. Card and
          billing details stay with Lemon Squeezy; we never see them.
        </li>
        <li>
          On your device only: the running timer and display preferences (browser storage), so the
          app works offline.
        </li>
      </ul>
      <H>Who processes it</H>
      <ul className="list-disc pl-5">
        <li>
          Google Firebase (Authentication and Cloud Firestore) stores your account and data and
          sends sign-in emails such as verification and password reset.
        </li>
        <li>Vercel hosts the website.</li>
        <li>Lemon Squeezy processes payments as merchant of record, if you buy Pro.</li>
        <li>
          YouTube streams the optional lofi music player; YouTube receives the usual request data
          (such as your IP address) only when you play it.
        </li>
      </ul>
      <H>How long we keep it</H>
      <p>
        As long as you have an account. Deleting your account in Settings deletes your data straight
        away; backups held by our providers expire on their own schedule. Payment records are kept
        by Lemon Squeezy as tax law requires.
      </p>
      <H>Your rights</H>
      <p>
        You can see, export (JSON or CSV from Settings), correct and delete your data yourself. For
        anything else, including questions about this policy, email{' '}
        <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. ClockWise is run by {OPERATOR}.
      </p>
    </LegalLayout>
  );
}

export function RefundsPage() {
  return (
    <LegalLayout title="Refund Policy">
      <p>
        If Pro isn&rsquo;t for you, ask for a refund within 14 days of a purchase or renewal and
        you&rsquo;ll get your money back in full, no questions asked.
      </p>
      <H>How to ask</H>
      <p>
        Reply to your Lemon Squeezy receipt, or email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>{' '}
        with the email address you bought with. Refunds go back to the original payment method; your
        bank may take a few days to show it.
      </p>
      <H>After a refund</H>
      <p>
        Pro ends when the refund is processed. Nothing you recorded is deleted; Pro features are
        just locked again.
      </p>
      <H>Cancelling instead</H>
      <p>
        You can cancel a subscription any time from Settings. It won&rsquo;t renew, and Pro stays
        active until the end of the period you paid for.
      </p>
    </LegalLayout>
  );
}
