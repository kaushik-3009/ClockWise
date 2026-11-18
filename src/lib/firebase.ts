import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  inMemoryPersistence,
  connectAuthEmulator,
  type Auth,
} from 'firebase/auth';

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

function hasRequiredConfig(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
  );
}

/**
 * Local development and testing against `npm run emulators` (see README). Opt-in
 * via an env var set at build/dev time; production deploys never set it.
 */
export const emulatorsEnabled = import.meta.env.VITE_USE_EMULATORS === 'true';

let app: FirebaseApp | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!app) {
    if (!hasRequiredConfig()) {
      throw new Error(
        'Firebase configuration is missing. Set VITE_FIREBASE_* environment variables.'
      );
    }
    app = initializeApp(firebaseConfig);
  }
  return app;
}

let auth: Auth | null = null;

export function getFirebaseAuth(): Auth {
  if (!auth) {
    // initializeAuth (instead of getAuth) skips the popup/redirect resolver.
    // We only use email/password, and the resolver loads apis.google.com/js/api.js
    // plus an auth iframe — on iOS that blocks onAuthStateChanged until it loads
    // or times out, which shows up as an endless spinner on launch.
    auth = initializeAuth(getFirebaseApp(), {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence],
    });
    if (emulatorsEnabled) {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    }
  }
  return auth;
}

/**
 * Firestore's IndexedDB layer can die after iOS suspends and resumes the PWA
 * ("IndexedDB connection lost" / "INTERNAL ASSERTION FAILED"). Once that happens
 * every listener is dead, so the only reliable recovery is a reload.
 */
export function isFatalFirestoreError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err ?? '');
  return /INTERNAL ASSERTION FAILED|IndexedDB|database connection is closing/i.test(message);
}
