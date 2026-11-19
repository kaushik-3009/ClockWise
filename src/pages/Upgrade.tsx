import { Link } from 'react-router-dom';
import { Check, Minus, Sparkles } from 'lucide-react';
import { usePageTitle } from '@/hooks/usePageTitle';
import { usePlan } from '@/hooks/usePlan';
import { useAuth } from '@/lib/useAuth';
import { CHECKOUT_URLS, FREE_LIMITS, PRICES, checkoutUrl } from '@/lib/plan';
import { formatDate } from '@/lib/time';
import { PageFrame } from '@/components/layout/PageFrame';

const ROWS: { feature: string; free: string | boolean; pro: string | boolean }[] = [
  { feature: 'Timer, projects and tasks', free: true, pro: true },
  { feature: 'Sync across devices, works offline', free: true, pro: true },
  { feature: 'Export your data (JSON, CSV)', free: true, pro: true },
  {
    feature: 'Statistics and Insights',
    free: `Last ${FREE_LIMITS.statsDays} days`,
    pro: 'All time',
  },
  { feature: 'Streaks and activity heatmap', free: 'This year', pro: 'Your whole history' },
  {
    feature: 'Custom timer templates',
    free: `Up to ${FREE_LIMITS.customTemplates}`,
    pro: 'Unlimited',
  },
  {
    feature: 'Ambient sounds and accent colours',
    free: `${FREE_LIMITS.ambientSounds.length} sounds, ${FREE_LIMITS.accentColors} colours`,
    pro: 'All of them',
  },
];

function Cell({ value }: { value: string | boolean }) {
  if (value === true)
    return <Check className="mx-auto h-4 w-4 text-success-text" aria-label="Included" />;
  if (value === false)
    return <Minus className="mx-auto h-4 w-4 text-text-muted" aria-label="Not included" />;
  return <span>{value}</span>;
}

const SOURCE_LABEL: Record<string, string> = {
  subscription: 'Pro subscription',
  lifetime: 'Pro for life',
  launch_grant: 'Pro, free as a thank-you for joining early',
  paywall_off: 'Everything is unlocked',
  free: 'Free plan',
};

export function UpgradePage() {
  usePageTitle('ClockWise Pro');
  const { user } = useAuth();
  const plan = usePlan();
  const yearly = user ? checkoutUrl(CHECKOUT_URLS.yearly, user.uid, user.email) : null;
  const lifetime = user ? checkoutUrl(CHECKOUT_URLS.lifetime, user.uid, user.email) : null;

  return (
    <PageFrame width="narrow">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-text-base">
          <Sparkles className="h-5 w-5 text-brand-text" aria-hidden="true" />
          ClockWise Pro
        </h1>
        <p className="text-sm text-text-sub">
          {plan.isPro && (plan.source === 'subscription' || plan.source === 'lifetime')
            ? 'Thanks for supporting ClockWise. Here’s everything your Pro plan includes.'
            : `All your history, every insight, and new Pro features as they ship, for ${PRICES.yearly.perMonth}.`}
        </p>
      </div>

      <p className="mb-6 rounded-lg border border-border-base bg-bg-card px-4 py-3 text-sm text-text-base">
        <span className="font-semibold">Your plan:</span> {SOURCE_LABEL[plan.source]}
        {plan.expiresAt !== null && plan.source !== 'paywall_off' && plan.graceEndsAt === null && (
          <>
            {' '}
            ·{' '}
            {plan.source !== 'subscription'
              ? 'until'
              : plan.renews === true
                ? 'renews'
                : plan.renews === false
                  ? 'ends'
                  : 'renews or ends'}{' '}
            {formatDate(plan.expiresAt)}
          </>
        )}
        {plan.graceEndsAt !== null && (
          <>
            {' '}
            · your renewal didn’t go through; Pro stays on until {formatDate(plan.graceEndsAt)}.
            {plan.manageUrl && (
              <>
                {' '}
                <a
                  href={plan.manageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-brand-text underline"
                >
                  Update payment
                </a>
              </>
            )}
          </>
        )}
      </p>

      {!plan.isPro || plan.source === 'launch_grant' ? (
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PriceCard
            title="Yearly"
            price={PRICES.yearly.label}
            note={`That's ${PRICES.yearly.perMonth}. Cancel any time.`}
            href={yearly}
            primary
          />
          <PriceCard
            title="Lifetime"
            price={PRICES.lifetime.label}
            note="Pay once, keep Pro for good."
            href={lifetime}
          />
        </div>
      ) : null}

      <div className="overflow-hidden rounded-lg border border-border-base">
        <table className="w-full text-sm">
          <caption className="sr-only">What Free and Pro include</caption>
          <thead className="bg-bg-secondary text-left text-text-sub">
            <tr>
              <th scope="col" className="px-3 py-3 sm:px-4 font-medium">
                Feature
              </th>
              <th scope="col" className="w-24 px-3 py-3 sm:px-4 text-center font-medium sm:w-44">
                Free
              </th>
              <th
                scope="col"
                className="w-24 px-3 py-3 sm:px-4 text-center font-medium text-brand-text sm:w-44"
              >
                Pro
              </th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.feature} className="border-t border-border-base text-text-base">
                <th scope="row" className="px-3 py-3 sm:px-4 text-left font-normal">
                  {row.feature}
                </th>
                <td className="px-3 py-3 sm:px-4 text-center">
                  <Cell value={row.free} />
                </td>
                <td className="px-3 py-3 sm:px-4 text-center font-medium">
                  <Cell value={row.pro} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-text-sub">
        Your data is always yours: exporting it stays free, and nothing is deleted if Pro ends.
        Payments are handled by Lemon Squeezy, our merchant of record; prices may include sales tax
        or VAT where you live.{' '}
        <Link to="/terms" className="underline">
          Terms
        </Link>{' '}
        ·{' '}
        <Link to="/refunds" className="underline">
          14-day refunds
        </Link>
      </p>
    </PageFrame>
  );
}

function PriceCard({
  title,
  price,
  note,
  href,
  primary,
}: {
  title: string;
  price: string;
  note: string;
  href: string | null;
  primary?: boolean;
}) {
  return (
    <div
      className={
        primary
          ? 'flex flex-col gap-2 rounded-lg border-2 border-brand bg-bg-card p-5'
          : 'flex flex-col gap-2 rounded-lg border border-border-base bg-bg-card p-5'
      }
    >
      <h2 className="text-sm font-semibold text-text-sub">{title}</h2>
      <p className="font-display text-3xl font-bold italic text-text-base">{price}</p>
      <p className="text-sm text-text-sub">{note}</p>
      {href ? (
        <a href={href} className={primary ? 'btn-primary mt-2' : 'btn-secondary mt-2'}>
          Get Pro
        </a>
      ) : (
        <button type="button" disabled className="btn-secondary mt-2 opacity-70">
          Payments open soon
        </button>
      )}
    </div>
  );
}
