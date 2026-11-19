// Cloud Functions for ClockWise. Deploy: firebase deploy --only functions
// (needs the Firebase pay-as-you-go plan). Secrets and settings are set with
//   firebase functions:secrets:set LEMONSQUEEZY_WEBHOOK_SECRET
// and LEMONSQUEEZY_LIFETIME_VARIANT_IDS in functions/.env (comma-separated).
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { onRequest } from 'firebase-functions/https';
import { defineSecret, defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { decide, merge, verifySignature, type StoredEntitlement } from './lemonsqueezy.js';

initializeApp();

const webhookSecret = defineSecret('LEMONSQUEEZY_WEBHOOK_SECRET');
// Comma-separated variant ids of the one-time "lifetime" product, e.g. 123456,123457.
const lifetimeVariants = defineString('LEMONSQUEEZY_LIFETIME_VARIANT_IDS', { default: '' });

/**
 * Lemon Squeezy webhook: payments and subscription changes set the account's
 * Pro status at users/{uid}/meta/entitlement, which clients can read but never
 * write (see firestore.rules). Always answers 200 for events it decides to
 * skip, so Lemon Squeezy doesn't retry them; 401 for a bad signature and 500
 * for a failure worth retrying.
 */
export const lemonSqueezyWebhook = onRequest(
  { secrets: [webhookSecret], cors: false, maxInstances: 5 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method not allowed');
      return;
    }
    if (!verifySignature(req.rawBody, req.get('X-Signature'), webhookSecret.value())) {
      logger.warn('Rejected a webhook with a bad signature');
      res.status(401).send('Bad signature');
      return;
    }

    const lifetimeVariantIds = lifetimeVariants
      .value()
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
    const decision = decide(req.body, { lifetimeVariantIds });
    if (decision.kind === 'ignore') {
      logger.info('Webhook ignored', { reason: decision.reason });
      res.status(200).send('ignored');
      return;
    }

    try {
      await getAuth().getUser(decision.uid);
    } catch {
      logger.warn('Webhook for an unknown account', { uid: decision.uid, ref: decision.ref });
      res.status(200).send('unknown account');
      return;
    }

    try {
      const ref = getFirestore().doc(`users/${decision.uid}/meta/entitlement`);
      const outcome = await getFirestore().runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const next = merge(snap.data() as StoredEntitlement | undefined, decision, Date.now());
        if (next) tx.set(ref, next);
        return next ? 'written' : 'skipped';
      });
      logger.info('Entitlement updated', { uid: decision.uid, kind: decision.kind, outcome });
      res.status(200).send(outcome);
    } catch (err) {
      logger.error('Writing the entitlement failed', err);
      res.status(500).send('error');
    }
  }
);
