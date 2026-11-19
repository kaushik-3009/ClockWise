import type { PlanSource } from '@/lib/plan';
import { formatDate } from '@/lib/time';

/** How a plan is named wherever it's shown (Settings → Plan and /upgrade). */
export const PLAN_LABEL: Record<PlanSource, string> = {
  subscription: 'Pro subscription',
  lifetime: 'Pro for life',
  launch_grant: 'Pro, free as a thank-you for joining early',
  paywall_off: 'Everything is unlocked',
  free: 'Free plan',
};

/**
 * When the plan changes, e.g. "renews Nov 18, 2027" or "until Jan 29, 2027",
 * or null when there's nothing to say (no end date, the paywall is off, or the
 * renewal failed: that has its own message).
 */
export function planEndLabel(plan: {
  source: PlanSource;
  expiresAt: number | null;
  graceEndsAt: number | null;
  renews: boolean | null;
}): string | null {
  if (plan.expiresAt === null || plan.source === 'paywall_off' || plan.graceEndsAt !== null) {
    return null;
  }
  const verb =
    plan.source !== 'subscription'
      ? 'until'
      : plan.renews === true
        ? 'renews'
        : plan.renews === false
          ? 'ends'
          : 'renews or ends';
  return `${verb} ${formatDate(plan.expiresAt)}`;
}
