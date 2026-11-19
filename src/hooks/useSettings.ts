import { useCallback } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { getFirebaseFirestore } from '@/lib/firestore';
import { useAuth } from '@/lib/useAuth';
import { useData } from '@/hooks/useData';
import { normalizeSettings } from '@/db/parse';
import { reportFailure } from '@/components/ui/Toast';
import { useTimerStore } from '@/stores/timerStore';
import type { TimerSettings } from '@/types';

export function useSettings() {
  const { user } = useAuth();
  const { settings, loading } = useData();
  const uid = user?.uid;
  const loaded = !loading.settings;

  const saveSettings = useCallback(
    (partial: Partial<TimerSettings>) => {
      if (!uid) return;
      // Merge over the latest settings the timer knows about (not a possibly
      // stale render-time copy), then clamp so bad input can't reach the timer.
      const next = normalizeSettings({ ...useTimerStore.getState().settings, ...partial });
      useTimerStore.getState().setSettings(next);
      const ref = doc(getFirebaseFirestore(), 'users', uid, 'settings', 'default');
      if (loaded) {
        reportFailure(setDoc(ref, next), 'Couldn’t save settings');
        return;
      }
      // Before the stored settings arrive, the rest of `next` is only defaults:
      // change just the given fields so they can't overwrite the real values.
      // With no stored document yet, the defaults are the real values.
      const changed: Record<string, unknown> = {};
      for (const key of Object.keys(partial) as (keyof TimerSettings)[]) changed[key] = next[key];
      const write = updateDoc(ref, changed).catch((err: { code?: string }) => {
        if (err?.code === 'not-found') return setDoc(ref, next);
        throw err;
      });
      reportFailure(write, 'Couldn’t save settings');
    },
    [uid, loaded]
  );

  return { settings, loading: loading.settings, saveSettings };
}
