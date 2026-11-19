import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
  type FirestoreError,
} from 'firebase/firestore';
import { isFatalFirestoreError } from '@/lib/firebase';
import { getFirebaseFirestore } from '@/lib/firestore';
import { useAuth } from '@/lib/useAuth';
import { DataContext, type DataContextValue } from '@/lib/dataContext';
import {
  normalizeSettings,
  parseProject,
  parseSession,
  parseTask,
  parseTemplate,
} from '@/db/parse';
import { DEFAULT_SETTINGS } from '@/db/queries/settings';
import { dailyRef, rebuildSummaries, summariesUpToDate, writeDays } from '@/db/queries/daily';
import {
  dayFingerprint,
  isDateKey,
  parseDayTotals,
  summarizeSessions,
  type DayTotals,
} from '@/lib/daily';
import { formatDateKey } from '@/lib/time';
import { accentAllowed, parseEntitlement, resolvePlan, type Entitlement } from '@/lib/plan';
import { resumeInterruptedDemoSeed, seedDefaultsOnly } from '@/db/seed';
import { useTimerStore } from '@/stores/timerStore';
import { useSyncStore } from '@/stores/syncStore';
import { toast } from '@/components/ui/Toast';
import { brandShades } from '@/lib/color';
import type { Project, Session, Task, TimerSettings, TimerTemplate } from '@/types';

const DAY_MS = 24 * 60 * 60 * 1000;
/**
 * Sessions are read for a date window, not all time. The app starts with a short
 * window (enough for the sidebar's weekly goal) so launching straight into the
 * timer stays fast for long-time users; pages that chart history widen it via
 * ensureSessionsSince (see useSessions).
 */
const INITIAL_WINDOW_DAYS = 35;
/** Wait for a burst of session changes to settle before updating daily summaries. */
const SUMMARY_SYNC_DELAY_MS = 1500;

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const INITIAL_LOADING = {
  projects: true,
  tasks: true,
  templates: true,
  sessions: true,
  settings: true,
  daily: true,
};

let reloadOffered = false;

function reportListenerError(source: string, err: FirestoreError) {
  // Firestore is shut down on sign-out (possibly from another tab); listeners
  // still attached at that moment fail harmlessly.
  if (/terminated|shutting down/i.test(err.message)) return;
  console.error(`[data] ${source} listener failed:`, err);
  if (isFatalFirestoreError(err)) {
    if (!reloadOffered) {
      reloadOffered = true;
      toast.error('Local storage stopped responding. Reload to reconnect.', {
        label: 'Reload',
        onClick: () => window.location.reload(),
      });
    }
    return;
  }
  toast.error(
    err.code === 'permission-denied'
      ? 'You no longer have access to this data. Try signing in again.'
      : `Couldn't load your ${source}. Check your connection.`
  );
}

/**
 * One set of Firestore listeners for the whole signed-in app. Previously every
 * page (and the always-mounted sidebar) opened its own listeners, re-reading the
 * user's entire session history on each navigation.
 */
export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;

  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [templates, setTemplates] = useState<TimerTemplate[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [settings, setSettings] = useState<TimerSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(INITIAL_LOADING);
  const [error, setError] = useState<string | null>(null);
  const [sessionsSince, setSessionsSince] = useState(() =>
    startOfDay(Date.now() - INITIAL_WINDOW_DAYS * DAY_MS)
  );
  /** The window `sessions` actually covers (lags sessionsSince while a wider one loads). */
  const [loadedSince, setLoadedSince] = useState<number | null>(null);
  /** Set once the loaded sessions are confirmed by the server, so they're complete. */
  const [serverSynced, setServerSynced] = useState(false);
  const [summaries, setSummaries] = useState<Map<string, DayTotals>>(() => new Map());
  const [summariesReady, setSummariesReady] = useState(false);
  const [summariesBuilding, setSummariesBuilding] = useState(false);
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);

  const done = useCallback(
    (key: keyof typeof INITIAL_LOADING) => setLoading((l) => (l[key] ? { ...l, [key]: false } : l)),
    []
  );

  const fail = useCallback(
    (key: keyof typeof INITIAL_LOADING, source: string) => (err: FirestoreError) => {
      reportListenerError(source, err);
      setError(err.message);
      done(key);
    },
    [done]
  );

  // Reset everything when the signed-in user changes (including sign-out), so
  // nothing from a previous account can leak into the next one.
  // This runs during render rather than in an effect so it lands before the
  // pages' effects ask for a wider session window, instead of undoing them.
  const [dataUid, setDataUid] = useState(uid);
  if (dataUid !== uid) {
    setDataUid(uid);
    setProjects([]);
    setTasks([]);
    setTemplates([]);
    setSessions([]);
    setSettings(DEFAULT_SETTINGS);
    setError(null);
    setLoading(INITIAL_LOADING);
    setSessionsSince(startOfDay(Date.now() - INITIAL_WINDOW_DAYS * DAY_MS));
    setLoadedSince(null);
    setServerSynced(false);
    setSummaries(new Map());
    setSummariesReady(false);
    setSummariesBuilding(false);
    setEntitlement(null);
  }

  useEffect(() => {
    if (!uid) return;
    const db = getFirebaseFirestore();
    const col = (name: string) => collection(db, 'users', uid, name);
    const unsubs = [
      onSnapshot(
        query(col('projects'), orderBy('created_at', 'desc')),
        (snap) => {
          setProjects(snap.docs.flatMap((d) => parseProject(d.id, d.data()) ?? []));
          done('projects');
        },
        fail('projects', 'projects')
      ),
      onSnapshot(
        query(col('tasks'), orderBy('created_at', 'desc')),
        (snap) => {
          setTasks(snap.docs.flatMap((d) => parseTask(d.id, d.data()) ?? []));
          done('tasks');
        },
        fail('tasks', 'tasks')
      ),
      onSnapshot(
        query(col('templates'), orderBy('created_at', 'asc')),
        (snap) => {
          setTemplates(snap.docs.flatMap((d) => parseTemplate(d.id, d.data()) ?? []));
          done('templates');
        },
        fail('templates', 'templates')
      ),
      onSnapshot(
        doc(db, 'users', uid, 'settings', 'default'),
        (snap) => {
          // A missing settings doc on the server means first-time setup never
          // finished (e.g. the signup page was closed mid-seed). Create defaults.
          if (!snap.exists() && !snap.metadata.fromCache) {
            seedDefaultsOnly(uid).catch((err) =>
              console.error('[data] Default setup failed:', err)
            );
          }
          const next = normalizeSettings(snap.data());
          setSettings(next);
          useTimerStore.getState().setSettings(next);
          done('settings');
        },
        fail('settings', 'settings')
      ),
      onSnapshot(
        dailyRef(uid),
        (snap) => {
          const next = new Map<string, DayTotals>();
          for (const d of snap.docs) if (isDateKey(d.id)) next.set(d.id, parseDayTotals(d.data()));
          setSummaries(next);
          done('daily');
        },
        fail('daily', 'history summary')
      ),
      // Pro status, written only by the server (payment webhook).
      onSnapshot(
        doc(db, 'users', uid, 'meta', 'entitlement'),
        (snap) => setEntitlement(parseEntitlement(snap.data())),
        (err) => console.error('[data] entitlement listener failed:', err)
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [uid, done, fail]);

  // Sessions are bounded by a date window instead of loading every session ever.
  useEffect(() => {
    if (!uid) return;
    const q = query(
      collection(getFirebaseFirestore(), 'users', uid, 'sessions'),
      where('started_at', '>=', sessionsSince),
      orderBy('started_at', 'desc')
    );
    setServerSynced(false);
    let first = true;
    return onSnapshot(
      q,
      // Metadata changes too, to learn when cached results are confirmed by the
      // server (the documents themselves often don't change at that point).
      { includeMetadataChanges: true },
      (snap) => {
        if (first || snap.docChanges().length > 0) {
          setSessions(snap.docs.flatMap((d) => parseSession(d.id, d.data()) ?? []));
          setLoadedSince(sessionsSince);
          first = false;
        }
        setServerSynced(!snap.metadata.fromCache);
        useSyncStore.getState().setServerConnected(!snap.metadata.fromCache);
        done('sessions');
      },
      fail('sessions', 'sessions')
    );
  }, [uid, sessionsSince, done, fail]);

  // Finish demo data that a reload cut short during sign-up.
  useEffect(() => {
    if (!uid) return;
    resumeInterruptedDemoSeed(uid)
      .then((resumed) => resumed && toast.success('Your demo data is ready.'))
      .catch((err) => console.error('[data] Demo data setup failed:', err));
  }, [uid]);

  // Build the daily summaries from the full history once per account. Skipped
  // offline: the local cache only holds part of the history.
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    (async () => {
      try {
        if (navigator.onLine && !(await summariesUpToDate(uid))) {
          if (!cancelled) setSummariesBuilding(true);
          await rebuildSummaries(uid);
        }
        if (!cancelled) setSummariesReady(true);
      } catch (err) {
        console.error('[data] Building daily summaries failed:', err);
      } finally {
        if (!cancelled) setSummariesBuilding(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid]);

  // Keep the summaries of loaded days in step with their sessions, whichever
  // way the sessions changed (timer, edits, import, another device). Only
  // complete, server-confirmed data is used, so a partial cache can never
  // overwrite a correct summary.
  useEffect(() => {
    if (!uid || !summariesReady || !serverSynced || loadedSince !== sessionsSince) return;
    if (loading.daily) return;
    const timer = window.setTimeout(() => {
      const live = summarizeSessions(sessions);
      const startKey = formatDateKey(new Date(loadedSince));
      const changes = new Map<string, DayTotals | null>();
      for (const [key, day] of live) {
        const stored = summaries.get(key);
        if (!stored || dayFingerprint(stored) !== dayFingerprint(day)) changes.set(key, day);
      }
      for (const key of summaries.keys()) {
        if (key >= startKey && !live.has(key)) changes.set(key, null);
      }
      if (changes.size > 0) {
        writeDays(uid, changes).catch((err) =>
          console.error('[data] Updating daily summaries failed:', err)
        );
      }
    }, SUMMARY_SYNC_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [
    uid,
    summariesReady,
    serverSynced,
    loadedSince,
    sessionsSince,
    sessions,
    summaries,
    loading.daily,
  ]);

  // Stored summaries for older days, live sessions for the loaded window.
  const dailyTotals = useMemo(() => {
    const merged = new Map<string, DayTotals>();
    const startKey = loadedSince === null ? '' : formatDateKey(new Date(loadedSince));
    for (const [key, day] of summaries) if (key < startKey) merged.set(key, day);
    for (const [key, day] of summarizeSessions(sessions)) merged.set(key, day);
    return merged;
  }, [summaries, sessions, loadedSince]);

  // Apply the accent colour from settings (a Pro colour falls back to the
  // default on the free plan).
  const isPro = resolvePlan({
    entitlement,
    accountCreatedAt: user?.metadata.creationTime ? Date.parse(user.metadata.creationTime) : null,
  }).isPro;
  const accent = accentAllowed(isPro, settings.accent_color)
    ? settings.accent_color
    : DEFAULT_SETTINGS.accent_color;
  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--color-brand', accent);
    const shades = brandShades(accent);
    root.setProperty('--brand-solid', shades.solid);
    root.setProperty('--brand-text-light', shades.textOnLight);
    root.setProperty('--brand-text-dark', shades.textOnDark);
  }, [accent]);

  const loadOlderSessions = useCallback(() => {
    setLoading((l) => ({ ...l, sessions: true }));
    setSessionsSince((since) => startOfDay(since - 180 * DAY_MS));
  }, []);

  const ensureSessionsSince = useCallback((ms: number) => {
    const target = startOfDay(ms);
    setSessionsSince((since) => {
      if (target >= since) return since;
      setLoading((l) => ({ ...l, sessions: true }));
      return target;
    });
  }, []);

  const value = useMemo<DataContextValue>(
    () => ({
      projects,
      tasks,
      templates,
      sessions,
      settings,
      loading,
      error,
      sessionsSince,
      loadOlderSessions,
      ensureSessionsSince,
      dailyTotals,
      summariesBuilding,
      entitlement,
    }),
    [
      projects,
      tasks,
      templates,
      sessions,
      settings,
      loading,
      error,
      sessionsSince,
      loadOlderSessions,
      ensureSessionsSince,
      dailyTotals,
      summariesBuilding,
      entitlement,
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
