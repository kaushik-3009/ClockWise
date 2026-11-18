import { create } from 'zustand';

/**
 * What the app knows about syncing with Firestore, beyond the browser's online
 * flag: writes that the server hasn't confirmed yet, and whether live data is
 * coming from the server or only from the local cache. Being "online" doesn't
 * mean Firestore is reachable (captive portals, firewalls, an outage).
 */
interface SyncState {
  pendingWrites: number;
  /** False while live data is served from the local cache only. */
  serverConnected: boolean;
  setServerConnected: (connected: boolean) => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  pendingWrites: 0,
  serverConnected: true,
  setServerConnected: (serverConnected) => set({ serverConnected }),
}));

/**
 * Count a write until the server confirms it (or rejects it). Firestore write
 * promises only settle on the server's answer, which never comes while offline.
 */
export function trackWrite(promise: Promise<unknown>): void {
  useSyncStore.setState((s) => ({ pendingWrites: s.pendingWrites + 1 }));
  const settle = () => useSyncStore.setState((s) => ({ pendingWrites: s.pendingWrites - 1 }));
  promise.then(settle, settle);
}
