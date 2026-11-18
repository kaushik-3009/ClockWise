import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { getFirebaseFirestore } from '@/lib/firestore';
import { parseSession } from '@/db/parse';
import { summarizeSessions, type DayTotals } from '@/lib/daily';

/** Bump to rebuild every user's summaries once (e.g. after changing what they hold). */
export const SUMMARIES_VERSION = 1;

const BATCH_LIMIT = 450;

export function dailyRef(userId: string) {
  return collection(getFirebaseFirestore(), 'users', userId, 'daily');
}

function metaRef(userId: string) {
  return doc(getFirebaseFirestore(), 'users', userId, 'meta', 'summaries');
}

/**
 * Write (or, for null, delete) daily summary docs. Summaries are pure functions
 * of the sessions, so writing the same day from two tabs or devices is harmless.
 */
export async function writeDays(userId: string, days: Map<string, DayTotals | null>) {
  const db = getFirebaseFirestore();
  const col = dailyRef(userId);
  const entries = [...days];
  for (let i = 0; i < entries.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const [key, totals] of entries.slice(i, i + BATCH_LIMIT)) {
      if (totals) batch.set(doc(col, key), { date: key, ...totals });
      else batch.delete(doc(col, key));
    }
    await batch.commit();
  }
}

export async function summariesUpToDate(userId: string): Promise<boolean> {
  const snap = await getDoc(metaRef(userId));
  return snap.exists() && snap.data().version === SUMMARIES_VERSION;
}

const running = new Map<string, Promise<void>>();

/**
 * Recompute every daily summary from the full session history. Runs once per
 * account (and after an import or demo seed, which can add sessions anywhere
 * in the past); from then on the data layer keeps recent days in sync.
 *
 * Rebuilds for the same account run one after another, so one that started
 * earlier (e.g. at sign-up, before the demo data was written) can't finish last
 * and overwrite a more complete one.
 */
export function rebuildSummaries(userId: string): Promise<void> {
  const previous = running.get(userId) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(() => rebuild(userId));
  running.set(userId, next);
  void next
    .finally(() => {
      if (running.get(userId) === next) running.delete(userId);
    })
    .catch(() => undefined);
  return next;
}

async function rebuild(userId: string): Promise<void> {
  const db = getFirebaseFirestore();
  // Cleared first, so a rebuild that's interrupted is redone on the next launch.
  await deleteDoc(metaRef(userId));
  const [sessionsSnap, dailySnap] = await Promise.all([
    getDocs(collection(db, 'users', userId, 'sessions')),
    getDocs(dailyRef(userId)),
  ]);
  const sessions = sessionsSnap.docs.flatMap((d) => parseSession(d.id, d.data()) ?? []);
  const days = new Map<string, DayTotals | null>(summarizeSessions(sessions));
  for (const d of dailySnap.docs) if (!days.has(d.id)) days.set(d.id, null);
  await writeDays(userId, days);

  await setDoc(metaRef(userId), { version: SUMMARIES_VERSION, built_at: Date.now() });
}
