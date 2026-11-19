// Lemon Squeezy (merchant of record) webhook logic, kept free of Firebase so it
// can be unit tested. index.ts applies what decide() returns to Firestore.
//
// Lemon Squeezy docs: webhooks are signed with an HMAC-SHA256 of the raw body
// (hex, in the X-Signature header); the account id travels in
// meta.custom_data.user_id, set by the checkout link's
// checkout[custom][user_id] parameter.
import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifySignature(
  rawBody: Buffer | string,
  signature: string | undefined,
  secret: string
): boolean {
  if (!signature || !secret) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature.trim(), 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The Pro record a payment produces (users/{uid}/meta/entitlement). */
export interface ProEntitlement {
  plan: 'pro';
  source: 'subscription' | 'lifetime';
  /** Epoch ms; null for lifetime. */
  expires_at: number | null;
  /** Lemon Squeezy's customer portal, where the subscriber manages billing. */
  manage_url: string | null;
  /** Subscriptions: whether it renews at expires_at (false once cancelled). */
  renews: boolean | null;
}

export type Decision =
  | { kind: 'grant'; uid: string; ref: string; eventAt: number; entitlement: ProEntitlement }
  | { kind: 'revoke'; uid: string; ref: string; eventAt: number }
  | { kind: 'ignore'; reason: string };

interface LsEvent {
  meta?: { event_name?: unknown; custom_data?: { user_id?: unknown } | null };
  data?: { type?: unknown; id?: unknown; attributes?: Record<string, unknown> };
}

const ms = (v: unknown): number | null => {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
};

const httpsUrl = (v: unknown): string | null =>
  typeof v === 'string' && v.startsWith('https://') ? v : null;

/** Firestore document id rules: non-empty, no slash, not "." / "..", not __x__. */
const isUid = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length > 0 &&
  v.length <= 128 &&
  !v.includes('/') &&
  v !== '.' &&
  v !== '..' &&
  !/^__.*__$/.test(v);

/**
 * What a webhook event means for the account. Subscriptions: active, on trial
 * and past due keep Pro until the next renewal (the app adds a few days of
 * grace); cancelled keeps it until the paid period ends; paused, unpaid and
 * expired end it. Orders only matter for the lifetime product (paid grants it
 * for good, refunded ends it); subscription orders are covered by the
 * subscription events.
 */
export function decide(body: unknown, opts: { lifetimeVariantIds: string[] }): Decision {
  const event = (typeof body === 'object' && body !== null ? body : {}) as LsEvent;
  const name = typeof event.meta?.event_name === 'string' ? event.meta.event_name : '';
  const uid = event.meta?.custom_data?.user_id;
  const attrs = event.data?.attributes ?? {};
  const id = event.data?.id;
  if (!isUid(uid)) return { kind: 'ignore', reason: 'no account id in custom data' };
  if (typeof id !== 'string' && typeof id !== 'number')
    return { kind: 'ignore', reason: 'no object id' };
  const eventAt = ms(attrs.updated_at) ?? ms(attrs.created_at) ?? 0;

  if (event.data?.type === 'subscriptions' && name.startsWith('subscription_')) {
    const ref = `subscription:${id}`;
    const status = attrs.status;
    const urls = (attrs.urls ?? {}) as Record<string, unknown>;
    const manage_url = httpsUrl(urls.customer_portal);
    if (status === 'active' || status === 'on_trial' || status === 'past_due') {
      // The client treats a subscription without an end date as no Pro, so
      // fall back to a month past the event; the next renewal event moves it.
      const until = ms(attrs.renews_at) ?? ms(attrs.ends_at) ?? eventAt + 32 * 24 * 3600 * 1000;
      return {
        kind: 'grant',
        uid,
        ref,
        eventAt,
        entitlement: {
          plan: 'pro',
          source: 'subscription',
          expires_at: until,
          manage_url,
          renews: true,
        },
      };
    }
    if (status === 'cancelled') {
      const until = ms(attrs.ends_at);
      if (until === null) return { kind: 'revoke', uid, ref, eventAt };
      return {
        kind: 'grant',
        uid,
        ref,
        eventAt,
        entitlement: {
          plan: 'pro',
          source: 'subscription',
          expires_at: until,
          manage_url,
          renews: false,
        },
      };
    }
    if (status === 'paused' || status === 'unpaid' || status === 'expired') {
      return { kind: 'revoke', uid, ref, eventAt };
    }
    return { kind: 'ignore', reason: `subscription status ${String(status)}` };
  }

  if (event.data?.type === 'orders' && (name === 'order_created' || name === 'order_refunded')) {
    const item = (attrs.first_order_item ?? {}) as Record<string, unknown>;
    const variant = item.variant_id === undefined ? '' : String(item.variant_id);
    if (!opts.lifetimeVariantIds.includes(variant)) {
      return { kind: 'ignore', reason: 'not the lifetime product' };
    }
    const ref = `order:${id}`;
    if (name === 'order_refunded' || attrs.status === 'refunded') {
      return { kind: 'revoke', uid, ref, eventAt };
    }
    if (attrs.status !== 'paid')
      return { kind: 'ignore', reason: `order status ${String(attrs.status)}` };
    return {
      kind: 'grant',
      uid,
      ref,
      eventAt,
      entitlement: {
        plan: 'pro',
        source: 'lifetime',
        expires_at: null,
        manage_url: null,
        renews: null,
      },
    };
  }

  return { kind: 'ignore', reason: `event ${name || 'unknown'}` };
}

/** The stored record, as far as merging needs it. */
export interface StoredEntitlement {
  plan?: unknown;
  source?: unknown;
  ref?: unknown;
  event_at?: unknown;
}

/**
 * The document to write for a decision given what is stored now, or null to
 * leave it alone. Webhooks can arrive late, twice or out of order, and an
 * account can hold a lifetime purchase and an old subscription at once:
 * - an event older than the stored one for the same purchase is skipped;
 * - a subscription never overrides or revokes a lifetime purchase;
 * - a revoke only ends the purchase it is about.
 */
export function merge(
  current: StoredEntitlement | undefined,
  decision: Exclude<Decision, { kind: 'ignore' }>,
  now: number
): Record<string, unknown> | null {
  const sameRef = current?.ref === decision.ref;
  if (sameRef && typeof current?.event_at === 'number' && current.event_at > decision.eventAt) {
    return null;
  }
  const holdsLifetime = current?.plan === 'pro' && current?.source === 'lifetime';
  if (holdsLifetime && !sameRef) return null;

  if (decision.kind === 'revoke') {
    if (!sameRef) return null;
    return {
      plan: 'free',
      source: current?.source ?? null,
      expires_at: null,
      manage_url: null,
      renews: null,
      ref: decision.ref,
      event_at: decision.eventAt,
      provider: 'lemonsqueezy',
      updated_at: now,
    };
  }
  return {
    ...decision.entitlement,
    ref: decision.ref,
    event_at: decision.eventAt,
    provider: 'lemonsqueezy',
    updated_at: now,
  };
}
