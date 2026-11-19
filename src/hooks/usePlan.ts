import { useMemo } from 'react';
import { useAuth } from '@/lib/useAuth';
import { useData } from '@/hooks/useData';
import { useToday } from '@/hooks/useToday';
import {
  CHECKOUT_URLS,
  FREE_LIMITS,
  PAYWALL_ENABLED,
  resolvePlan,
  type PlanState,
} from '@/lib/plan';

/** The signed-in account's plan, plus the free limits for gating. */
export function usePlan(): PlanState & {
  limits: typeof FREE_LIMITS;
  paywallEnabled: boolean;
  /** Where a subscriber manages billing, if known. */
  manageUrl: string | null;
  /** Subscriptions: whether it renews at expiresAt (null if unknown). */
  renews: boolean | null;
} {
  const { user } = useAuth();
  const { entitlement } = useData();
  // Re-evaluated daily so a grant or subscription that ends while the app is open takes effect.
  const today = useToday();
  const created = user?.metadata.creationTime ? Date.parse(user.metadata.creationTime) : null;
  const state = useMemo(
    () => resolvePlan({ entitlement, accountCreatedAt: created }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-evaluate when the day changes
    [entitlement, created, today]
  );
  return {
    ...state,
    limits: FREE_LIMITS,
    paywallEnabled: PAYWALL_ENABLED,
    manageUrl: entitlement?.manage_url ?? CHECKOUT_URLS.manage ?? null,
    renews: state.source === 'subscription' ? (entitlement?.renews ?? null) : null,
  };
}
