// Firestore lives apart from lib/firebase.ts (app + auth) so the landing and
// sign-in pages don't download the Firestore SDK, which only the signed-in app
// uses.
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  terminate,
  clearIndexedDbPersistence,
  connectFirestoreEmulator,
  type Firestore,
} from 'firebase/firestore';
import { getFirebaseApp, emulatorsEnabled } from '@/lib/firebase';

let firestore: Firestore | null = null;

export function getFirebaseFirestore(): Firestore {
  if (!firestore) {
    const base = { ignoreUndefinedProperties: true } as const;
    try {
      // Persistent local cache enables offline reads/writes (synced when back online)
      // and works across multiple open tabs.
      firestore = initializeFirestore(getFirebaseApp(), {
        ...base,
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });
    } catch (err) {
      // IndexedDB can be unavailable (private mode, storage pressure on iOS).
      // Fall back to an in-memory cache rather than failing to start.
      console.warn('[firebase] Persistent cache unavailable, using memory cache:', err);
      firestore = initializeFirestore(getFirebaseApp(), {
        ...base,
        localCache: memoryLocalCache(),
      });
    }
    if (emulatorsEnabled) connectFirestoreEmulator(firestore, '127.0.0.1', 8080);
  }
  return firestore;
}

/**
 * Shut down Firestore and wipe its on-device cache so the next account to sign in
 * on this device can't see the previous user's data. A fresh instance is created
 * on the next getFirebaseFirestore() call.
 */
export async function resetFirestore(): Promise<void> {
  if (!firestore) return;
  const db = firestore;
  firestore = null;
  try {
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch (err) {
    console.warn('[firebase] Could not clear local cache:', err);
  }
}
