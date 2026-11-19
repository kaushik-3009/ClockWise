import { useCallback, useEffect, useMemo } from 'react';
import { useAuth } from '@/lib/useAuth';
import { useData } from '@/hooks/useData';
import { reportFailure } from '@/components/ui/Toast';
import { createSession, updateSession, deleteSession } from '@/db/queries/sessions';
import type { Session } from '@/types';

const DAY_MS = 24 * 60 * 60 * 1000;
/**
 * Enough for every stat period with its comparison (this month vs last month).
 * Longer-range views use the daily summaries (useDailyTotals) instead.
 */
export const STATS_WINDOW_DAYS = 70;

/** Window (in days) that reaches back to `date`, and at least STATS_WINDOW_DAYS. */
export function windowReaching(date: Date): number {
  return Math.max(STATS_WINDOW_DAYS, Math.ceil((Date.now() - date.getTime()) / DAY_MS) + 1);
}

/**
 * Sessions in the shared window. `windowDays` is how far back the caller needs;
 * the window only ever widens. Pages ask for what they chart; the always-mounted
 * sidebar asks for just the current week.
 */
export function useSessions(projectId?: string, windowDays = STATS_WINDOW_DAYS) {
  const { user } = useAuth();
  const {
    sessions: all,
    loading,
    sessionsSince,
    loadOlderSessions,
    ensureSessionsSince,
  } = useData();
  const uid = user?.uid;

  useEffect(() => {
    ensureSessionsSince(Date.now() - windowDays * DAY_MS);
  }, [ensureSessionsSince, windowDays]);

  const sessions = useMemo(
    () => (projectId ? all.filter((s) => s.project_id === projectId) : all),
    [all, projectId]
  );

  const addSession = useCallback(
    (data: Omit<Session, 'id' | 'user_id'>) => {
      if (!uid) return;
      // Widen the window over an old date so its daily summary gets updated.
      ensureSessionsSince(data.started_at);
      reportFailure(createSession(uid, data).written, "Couldn't save the session");
    },
    [uid, ensureSessionsSince]
  );

  const editSession = useCallback(
    (id: string, changes: Partial<Omit<Session, 'id' | 'user_id'>>) => {
      if (!uid) return;
      if (changes.started_at !== undefined) ensureSessionsSince(changes.started_at);
      reportFailure(updateSession(uid, id, changes), "Couldn't update session");
    },
    [uid, ensureSessionsSince]
  );

  const removeSession = useCallback(
    (id: string) => {
      if (!uid) return;
      reportFailure(deleteSession(uid, id), "Couldn't delete session");
    },
    [uid]
  );

  return {
    sessions,
    loading: loading.sessions,
    sessionsSince,
    loadOlderSessions,
    addSession,
    editSession,
    removeSession,
  };
}
