import { describe, it, expect } from 'vitest';
import { accentAllowed, ambientAllowed, checkoutUrl, parseEntitlement, resolvePlan } from '../plan';

const DAY = 86_400_000;
const NOW = Date.parse('2027-01-15T12:00:00Z');
const LAUNCH = Date.parse('2027-01-01T00:00:00Z');

describe('resolvePlan', () => {
  it('treats everyone as Pro while the paywall is off', () => {
    const p = resolvePlan({ paywallEnabled: false, entitlement: null, accountCreatedAt: NOW });
    expect(p).toMatchObject({ isPro: true, source: 'paywall_off' });
  });

  it('is free without an entitlement for a new account', () => {
    const p = resolvePlan({
      paywallEnabled: true,
      entitlement: null,
      accountCreatedAt: NOW - DAY,
      launchDate: LAUNCH,
      now: NOW,
    });
    expect(p).toMatchObject({ isPro: false, plan: 'free', source: 'free' });
  });

  it('gives accounts from before the launch 90 days of Pro', () => {
    const base = {
      paywallEnabled: true,
      entitlement: null,
      accountCreatedAt: LAUNCH - 10 * DAY,
      launchDate: LAUNCH,
    };
    expect(resolvePlan({ ...base, now: NOW })).toMatchObject({
      isPro: true,
      source: 'launch_grant',
      expiresAt: LAUNCH + 90 * DAY,
    });
    expect(resolvePlan({ ...base, now: LAUNCH + 91 * DAY }).isPro).toBe(false);
  });

  it('honours a subscription, with 3 days of grace after it lapses', () => {
    const entitlement = parseEntitlement({
      plan: 'pro',
      source: 'subscription',
      expires_at: NOW - DAY,
    });
    const base = { paywallEnabled: true, entitlement, accountCreatedAt: NOW, launchDate: LAUNCH };
    expect(resolvePlan({ ...base, now: NOW }).source).toBe('subscription');
    expect(resolvePlan({ ...base, now: NOW + 3 * DAY }).isPro).toBe(false);
    expect(resolvePlan({ ...base, now: NOW }).graceEndsAt).toBe(NOW + 2 * DAY);
    expect(resolvePlan({ ...base, now: NOW - 2 * DAY }).graceEndsAt).toBeNull();
  });

  it('fails closed on a malformed entitlement', () => {
    expect(parseEntitlement({ plan: 'pro', source: 'subscription' })).toBeNull();
    expect(parseEntitlement({ plan: 'pro', source: 'grant', expires_at: 'soon' })).toBeNull();
    expect(parseEntitlement({ plan: 'pro', source: 'gift', expires_at: NOW })).toBeNull();
    expect(parseEntitlement({ plan: 'pro', expires_at: NOW })).toBeNull();
  });

  it('reads an expiry given in seconds', () => {
    const e = parseEntitlement({ plan: 'pro', source: 'grant', expires_at: NOW / 1000 });
    expect(e?.expires_at).toBe(NOW);
  });

  it('keeps lifetime Pro forever', () => {
    const entitlement = parseEntitlement({ plan: 'pro', source: 'lifetime', expires_at: 5 });
    const p = resolvePlan({
      paywallEnabled: true,
      entitlement,
      accountCreatedAt: NOW,
      now: NOW + 5000 * DAY,
    });
    expect(p).toMatchObject({ isPro: true, source: 'lifetime', expiresAt: null });
  });
});

describe('parseEntitlement', () => {
  it('ignores anything that is not a Pro record', () => {
    expect(parseEntitlement(undefined)).toBeNull();
    expect(parseEntitlement({ plan: 'free' })).toBeNull();
    expect(parseEntitlement({ plan: 'pro', source: 'weird', expires_at: 'soon' })).toBeNull();
    expect(
      parseEntitlement({
        plan: 'pro',
        source: 'lifetime',
        manage_url: 'https://store.example/billing',
      })?.manage_url
    ).toBe('https://store.example/billing');
    expect(
      parseEntitlement({ plan: 'pro', source: 'lifetime', manage_url: 'javascript:alert(1)' })
        ?.manage_url
    ).toBe(null);
  });
});

describe('limits and checkout', () => {
  it('limits sounds and colours on the free plan only', () => {
    expect(ambientAllowed(false, 'rain')).toBe(true);
    expect(ambientAllowed(false, 'off')).toBe(true);
    expect(ambientAllowed(false, 'cafe')).toBe(false);
    expect(ambientAllowed(true, 'cafe')).toBe(true);
    expect(accentAllowed(false, '#e8521a')).toBe(true);
    expect(accentAllowed(false, '#3B82F6')).toBe(false);
    expect(accentAllowed(true, '#3B82F6')).toBe(true);
  });

  it('puts the account id into the checkout link', () => {
    expect(checkoutUrl('https://pay.example/c?ref={uid}', 'a b')).toBe(
      'https://pay.example/c?ref=a%20b'
    );
    expect(checkoutUrl(undefined, 'x')).toBeNull();
    expect(
      checkoutUrl('https://s.example/buy/1?c[uid]={uid}&c[email]={email}', 'u1', 'a+b@x.dev')
    ).toBe('https://s.example/buy/1?c[uid]=u1&c[email]=a%2Bb%40x.dev');
  });
});
