import { PRESET_COLORS } from '@/lib/constants';

// Free vs Pro. Everything about who gets what lives here, so the limits and
// the launch rules can change in one place.
//
// The paywall ships switched off (VITE_PAYWALL unset): everyone is treated as
// Pro and no upsell is shown. Turning it on is a deploy-time switch.

export type Plan = 'free' | 'pro';

/** Why an account is on its plan; shown in Settings. */
export type PlanSource = 'paywall_off' | 'subscription' | 'lifetime' | 'launch_grant' | 'free';

export const PAYWALL_ENABLED = import.meta.env.VITE_PAYWALL === 'true';

/** Accounts created before this date get Pro free for LAUNCH_GRANT_DAYS from it. */
/** A plain YYYY-MM-DD is midnight local time (Date.parse would make it UTC). */
export function parseLaunchDate(value: string | undefined): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  return Date.parse(value ?? '');
}

const LAUNCH_DATE = parseLaunchDate(import.meta.env.VITE_PAYWALL_LAUNCH);
const LAUNCH_GRANT_DAYS = 90;
const DAY_MS = 86_400_000;

export const FREE_LIMITS = {
  /** Statistics and Insights periods that start further back are Pro. */
  statsDays: 30,
  /** Templates a free account can create (the stock ones don't count). */
  customTemplates: 4,
  ambientSounds: ['rain', 'white'] as readonly string[],
  /** The first N accent presets are free. */
  accentColors: 3,
} as const;

export const PRICES = {
  yearly: { amount: 12, label: '$12 a year', perMonth: '$1 a month' },
  lifetime: { amount: 24, label: '$24 once' },
} as const;

/**
 * Checkout links from the payment provider (Lemon Squeezy), with `{uid}` where
 * the account id goes and optionally `{email}` to prefill it, e.g.
 * https://STORE.lemonsqueezy.com/buy/VARIANT?checkout[custom][user_id]={uid}&checkout[email]={email}
 * The webhook (functions/) reads the account id back from the custom data.
 */
export const CHECKOUT_URLS = {
  yearly: import.meta.env.VITE_CHECKOUT_URL_YEARLY as string | undefined,
  lifetime: import.meta.env.VITE_CHECKOUT_URL_LIFETIME as string | undefined,
  manage: import.meta.env.VITE_MANAGE_SUBSCRIPTION_URL as string | undefined,
};

export function checkoutUrl(
  template: string | undefined,
  uid: string,
  email?: string | null
): string | null {
  if (!template) return null;
  return template
    .split('{uid}')
    .join(encodeURIComponent(uid))
    .split('{email}')
    .join(encodeURIComponent(email ?? ''));
}

/**
 * Pro granted by the server (written by the payment webhook; clients can't
 * write it). Stored at users/{uid}/meta/entitlement.
 */
export interface Entitlement {
  plan: Plan;
  source: 'subscription' | 'lifetime' | 'grant';
  /** Epoch ms; null = no end (lifetime). */
  expires_at: number | null;
  /** The provider's customer portal for this subscriber (manage billing, cancel). */
  manage_url: string | null;
  /** Subscriptions: true if it renews at expires_at, false once cancelled, null if unknown. */
  renews: boolean | null;
}

export function parseEntitlement(data: unknown): Entitlement | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d.plan !== 'pro') return null;
  // Fail closed: anything malformed means no Pro rather than Pro forever.
  if (d.source !== 'subscription' && d.source !== 'lifetime' && d.source !== 'grant') return null;
  const source = d.source;
  let expires =
    typeof d.expires_at === 'number' && Number.isFinite(d.expires_at) ? d.expires_at : null;
  // Accept a time in seconds too (a hand-written grant), not just milliseconds.
  if (expires !== null && expires < 1e12) expires *= 1000;
  if (source !== 'lifetime' && expires === null) return null;
  const manage =
    typeof d.manage_url === 'string' && d.manage_url.startsWith('https://') ? d.manage_url : null;
  return {
    plan: 'pro',
    source,
    expires_at: source === 'lifetime' ? null : expires,
    manage_url: manage,
    renews: typeof d.renews === 'boolean' ? d.renews : null,
  };
}

export interface PlanState {
  plan: Plan;
  isPro: boolean;
  source: PlanSource;
  /** When Pro ends, if it does (epoch ms). */
  expiresAt: number | null;
  /**
   * Set when a subscription's paid period is over and Pro only continues for
   * the grace period (renewal failed or is late): when that grace ends.
   */
  graceEndsAt: number | null;
}

export function resolvePlan({
  paywallEnabled = PAYWALL_ENABLED,
  entitlement,
  accountCreatedAt,
  launchDate = LAUNCH_DATE,
  now = Date.now(),
}: {
  paywallEnabled?: boolean;
  entitlement: Entitlement | null;
  accountCreatedAt: number | null;
  launchDate?: number;
  now?: number;
}): PlanState {
  const pro = (source: PlanSource, expiresAt: number | null): PlanState => ({
    plan: 'pro',
    isPro: true,
    source,
    expiresAt,
    graceEndsAt: null,
  });
  if (!paywallEnabled) return pro('paywall_off', null);

  if (entitlement) {
    // A lapsed subscription keeps working for a 3-day grace period, so a late
    // renewal webhook (or a phone that's been offline) doesn't lock anyone out.
    const graceEnd = entitlement.expires_at === null ? null : entitlement.expires_at + 3 * DAY_MS;
    if (graceEnd === null || now < graceEnd) {
      const state = pro(
        entitlement.source === 'lifetime' ? 'lifetime' : 'subscription',
        entitlement.expires_at
      );
      if (graceEnd !== null && entitlement.expires_at !== null && now >= entitlement.expires_at)
        state.graceEndsAt = graceEnd;
      return state;
    }
  }

  if (Number.isFinite(launchDate) && accountCreatedAt !== null && accountCreatedAt < launchDate) {
    const grantEnd = launchDate + LAUNCH_GRANT_DAYS * DAY_MS;
    if (now < grantEnd) return pro('launch_grant', grantEnd);
  }

  return { plan: 'free', isPro: false, source: 'free', expiresAt: null, graceEndsAt: null };
}

/** Whether a setting value is usable on this plan. */
export function ambientAllowed(isPro: boolean, sound: string): boolean {
  return isPro || sound === 'off' || FREE_LIMITS.ambientSounds.includes(sound);
}

export function accentAllowed(isPro: boolean, color: string): boolean {
  return (
    isPro ||
    PRESET_COLORS.slice(0, FREE_LIMITS.accentColors).some(
      (c) => c.value.toLowerCase() === color.toLowerCase()
    )
  );
}

/** Earliest date (epoch ms) a free account can look at in Statistics and Insights. */
export function freeStatsCutoff(now = Date.now()): number {
  const d = new Date(now - FREE_LIMITS.statsDays * DAY_MS);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
