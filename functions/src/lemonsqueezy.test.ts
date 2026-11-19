import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import { decide, merge, verifySignature } from './lemonsqueezy.js';

const LIFETIME = { lifetimeVariantIds: ['999'] };
const T0 = '2027-01-10T10:00:00.000000Z';
const T1 = '2027-01-11T10:00:00.000000Z';

function sub(event: string, status: string, extra: Record<string, unknown> = {}, uid = 'user1') {
  return {
    meta: { event_name: event, custom_data: { user_id: uid } },
    data: {
      type: 'subscriptions',
      id: '42',
      attributes: {
        status,
        renews_at: '2028-01-10T10:00:00.000000Z',
        ends_at: null,
        updated_at: T0,
        urls: { customer_portal: 'https://store.lemonsqueezy.com/billing?x=1' },
        ...extra,
      },
    },
  };
}

function order(event: string, status: string, variant = 999) {
  return {
    meta: { event_name: event, custom_data: { user_id: 'user1' } },
    data: {
      type: 'orders',
      id: '7',
      attributes: { status, first_order_item: { variant_id: variant }, updated_at: T0 },
    },
  };
}

describe('verifySignature', () => {
  it('accepts the HMAC of the raw body and rejects anything else', () => {
    const body = '{"meta":{}}';
    const sig = createHmac('sha256', 'shh').update(body).digest('hex');
    expect(verifySignature(body, sig, 'shh')).toBe(true);
    expect(verifySignature(body + ' ', sig, 'shh')).toBe(false);
    expect(verifySignature(body, sig, 'other')).toBe(false);
    expect(verifySignature(body, undefined, 'shh')).toBe(false);
    expect(verifySignature(body, 'abc', 'shh')).toBe(false);
  });
});

describe('decide', () => {
  it('grants Pro until renewal for active, trial and past-due subscriptions', () => {
    for (const status of ['active', 'on_trial', 'past_due']) {
      const d = decide(sub('subscription_updated', status), LIFETIME);
      expect(d).toMatchObject({
        kind: 'grant',
        uid: 'user1',
        ref: 'subscription:42',
        entitlement: {
          source: 'subscription',
          expires_at: Date.parse('2028-01-10T10:00:00Z'),
          manage_url: 'https://store.lemonsqueezy.com/billing?x=1',
        },
      });
    }
  });

  it('keeps Pro to the end of the paid period after cancelling', () => {
    const d = decide(
      sub('subscription_cancelled', 'cancelled', { ends_at: '2027-06-01T00:00:00Z' }),
      LIFETIME
    );
    expect(d).toMatchObject({
      kind: 'grant',
      entitlement: { expires_at: Date.parse('2027-06-01T00:00:00Z') },
    });
  });

  it('ends Pro for expired, unpaid and paused subscriptions', () => {
    for (const status of ['expired', 'unpaid', 'paused']) {
      expect(decide(sub('subscription_updated', status), LIFETIME).kind).toBe('revoke');
    }
  });

  it('grants lifetime for a paid lifetime order and ends it on refund', () => {
    expect(decide(order('order_created', 'paid'), LIFETIME)).toMatchObject({
      kind: 'grant',
      entitlement: { source: 'lifetime', expires_at: null },
    });
    expect(decide(order('order_refunded', 'refunded'), LIFETIME).kind).toBe('revoke');
    expect(decide(order('order_created', 'paid', 123), LIFETIME).kind).toBe('ignore');
  });

  it('ignores events without a usable account id', () => {
    expect(decide(sub('subscription_created', 'active', {}, ''), LIFETIME).kind).toBe('ignore');
    expect(decide(sub('subscription_created', 'active', {}, 'a/b'), LIFETIME).kind).toBe('ignore');
    expect(decide({}, LIFETIME).kind).toBe('ignore');
  });
});

describe('merge', () => {
  const grant = decide(sub('subscription_updated', 'active'), LIFETIME);
  const now = 1;
  if (grant.kind !== 'grant') throw new Error('setup');

  it('writes a first grant', () => {
    expect(merge(undefined, grant, now)).toMatchObject({ plan: 'pro', ref: 'subscription:42' });
  });

  it('skips an older event for the same purchase', () => {
    const stored = {
      plan: 'pro',
      source: 'subscription',
      ref: 'subscription:42',
      event_at: Date.parse(T1),
    };
    expect(merge(stored, grant, now)).toBeNull();
  });

  it('never lets a subscription override or revoke a lifetime purchase', () => {
    const lifetime = { plan: 'pro', source: 'lifetime', ref: 'order:7', event_at: 0 };
    expect(merge(lifetime, grant, now)).toBeNull();
    const revoke = decide(sub('subscription_expired', 'expired'), LIFETIME);
    if (revoke.kind !== 'revoke') throw new Error('setup');
    expect(merge(lifetime, revoke, now)).toBeNull();
  });

  it('only revokes the purchase the event is about', () => {
    const revoke = decide(sub('subscription_expired', 'expired'), LIFETIME);
    if (revoke.kind !== 'revoke') throw new Error('setup');
    expect(
      merge(
        { plan: 'pro', source: 'subscription', ref: 'subscription:1', event_at: 0 },
        revoke,
        now
      )
    ).toBeNull();
    expect(
      merge(
        { plan: 'pro', source: 'subscription', ref: 'subscription:42', event_at: 0 },
        revoke,
        now
      )
    ).toMatchObject({
      plan: 'free',
    });
  });

  it('lets a lifetime purchase replace a subscription', () => {
    const life = decide(order('order_created', 'paid'), LIFETIME);
    if (life.kind !== 'grant') throw new Error('setup');
    expect(
      merge({ plan: 'pro', source: 'subscription', ref: 'subscription:42', event_at: 0 }, life, now)
    ).toMatchObject({
      source: 'lifetime',
      expires_at: null,
    });
  });
});
