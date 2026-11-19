import {
  collection,
  getDoc,
  getDocs,
  writeBatch,
  doc,
  type DocumentReference,
} from 'firebase/firestore';
import { getFirebaseFirestore } from '@/lib/firestore';
import { stripUndefined } from '@/db/clean';
import { DEFAULT_SETTINGS } from '@/db/queries/settings';
import { rebuildSummaries } from '@/db/queries/daily';
import type { Project, Task, Session, TimerTemplate } from '@/types';

const PROJECT_SEEDS: Omit<Project, 'id' | 'created_at' | 'user_id'>[] = [
  {
    name: 'University',
    description: 'Bachelor degree coursework and assignments',
    color: 'blue',
    status: 'active',
  },
  {
    name: 'Side Hustle',
    description: 'Freelance web development projects',
    color: 'orange',
    status: 'active',
  },
  {
    name: 'Fitness',
    description: 'Workout planning and meal prep',
    color: 'green',
    status: 'active',
  },
  { name: 'Reading', description: 'Books and articles backlog', color: 'purple', status: 'active' },
  { name: 'Language Learning', description: 'Japanese N2 prep', color: 'teal', status: 'active' },
  {
    name: 'Open Source',
    description: 'Contributions to Dexie and other tools',
    color: 'slate',
    status: 'active',
  },
  {
    name: 'Music Production',
    description: 'Ableton projects and mixing',
    color: 'red',
    status: 'active',
  },
  {
    name: 'Gardening',
    description: 'Vegetable patch planning',
    color: 'yellow',
    status: 'archived',
  },
];

const TASK_SEEDS: { name: string; projectIndex: number }[] = [
  { name: 'Economics II Essay', projectIndex: 0 },
  { name: 'Maths Problem Set 4', projectIndex: 0 },
  { name: 'Physics Lab Report', projectIndex: 0 },
  { name: 'History Reading Notes', projectIndex: 0 },
  { name: 'Client Landing Page', projectIndex: 1 },
  { name: 'Invoice Dashboard', projectIndex: 1 },
  { name: 'API Integration', projectIndex: 1 },
  { name: 'Leg Day Routine', projectIndex: 2 },
  { name: 'Meal Prep Sunday', projectIndex: 2 },
  { name: 'Deep Work by Cal Newport', projectIndex: 3 },
  { name: 'Atomic Habits review', projectIndex: 3 },
  { name: 'Kanji Drill Set 12', projectIndex: 4 },
  { name: 'Listening Practice NHK', projectIndex: 4 },
  { name: 'Grammar Workbook Ch.5', projectIndex: 4 },
  { name: 'Dexie Docs Update', projectIndex: 5 },
  { name: 'Bug fix #442', projectIndex: 5 },
  { name: 'Track arrangement — Midnight', projectIndex: 6 },
  { name: 'Mixing vocals', projectIndex: 6 },
  { name: 'Compost planning', projectIndex: 7 },
  { name: 'Seed order', projectIndex: 7 },
];

// Fixed (not random) IDs so re-seeding is idempotent — running this twice (e.g. a
// double-submit, or a retried signup) overwrites the same docs instead of creating dupes.
const DEFAULT_TEMPLATES: Omit<TimerTemplate, 'created_at' | 'user_id'>[] = [
  {
    id: 'default-classic-pomodoro',
    name: 'Classic Pomodoro',
    focus_minutes: 25,
    short_break_minutes: 5,
    long_break_minutes: 15,
    phases_per_session: 8,
    long_break_after_n: 4,
  },
  {
    id: 'default-deep-work',
    name: 'Deep Work',
    focus_minutes: 50,
    short_break_minutes: 10,
    long_break_minutes: 30,
    phases_per_session: 4,
    long_break_after_n: 2,
  },
  {
    id: 'default-quick-sprint',
    name: 'Quick Sprint',
    focus_minutes: 15,
    short_break_minutes: 3,
    long_break_minutes: 10,
    phases_per_session: 6,
    long_break_after_n: 3,
  },
  {
    id: 'default-study-session',
    name: 'Study Session',
    focus_minutes: 45,
    short_break_minutes: 10,
    long_break_minutes: 20,
    phases_per_session: 10,
    long_break_after_n: 3,
  },
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[randInt(0, arr.length - 1)];
}

function weightedPick<T>(arr: T[], weights: number[]): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < arr.length; i++) {
    r -= weights[i];
    if (r <= 0) return arr[i];
  }
  return arr[arr.length - 1];
}

/** Commit writes in chunks — a single Firestore batch is capped at 500 operations. */
async function commitInChunks(
  ops: Array<{ ref: DocumentReference; data?: object }>,
  chunkSize = 450
): Promise<void> {
  const db = getFirebaseFirestore();
  for (let i = 0; i < ops.length; i += chunkSize) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + chunkSize)) {
      if (op.data) batch.set(op.ref, op.data);
      else batch.delete(op.ref);
    }
    await batch.commit();
  }
}

async function hasExistingData(userId: string): Promise<boolean> {
  const db = getFirebaseFirestore();
  const projectsSnap = await getDocs(collection(db, 'users', userId, 'projects'));
  return projectsSnap.size > 0;
}

export async function seedNewUser(userId: string, includeDemoData = false): Promise<void> {
  if (!includeDemoData) {
    await seedDefaultsOnly(userId);
    return;
  }

  if (await hasExistingData(userId)) return;

  const db = getFirebaseFirestore();
  const ops: Array<{ ref: DocumentReference; data: object }> = [];
  const now = Date.now();

  // Insert projects
  const projects: Project[] = PROJECT_SEEDS.map((p) => ({
    ...p,
    user_id: userId,
    id: crypto.randomUUID(),
    // Before the 90 days of generated sessions, so no project predates its own work.
    created_at: now - randInt(91, 180) * 24 * 60 * 60 * 1000,
  }));
  const projectCol = collection(db, 'users', userId, 'projects');
  projects.forEach((p) => ops.push({ ref: doc(projectCol, p.id), data: p }));

  // Insert tasks
  const tasks: Task[] = TASK_SEEDS.map((t) => {
    const createdAt = now - randInt(7 * 24 * 60 * 60 * 1000, 85 * 24 * 60 * 60 * 1000);
    const ageDays = (now - createdAt) / (24 * 60 * 60 * 1000);
    const completionChance = Math.min(0.2 + ageDays * 0.015, 0.85);
    return {
      user_id: userId,
      id: crypto.randomUUID(),
      project_id: projects[t.projectIndex].id,
      name: t.name,
      is_completed: Math.random() < completionChance,
      created_at: createdAt,
    };
  });
  const taskCol = collection(db, 'users', userId, 'tasks');
  tasks.forEach((t) => ops.push({ ref: doc(taskCol, t.id), data: t }));

  // Generate sessions
  const sessions: Session[] = [];
  const activeProjectsList = projects.filter((p) => p.status === 'active');
  const activeTasksList = tasks.filter((t) => !t.is_completed);

  for (let dayOffset = 89; dayOffset >= 0; dayOffset--) {
    const dayBase = new Date(now);
    dayBase.setHours(0, 0, 0, 0);
    dayBase.setDate(dayBase.getDate() - dayOffset);
    const dayOfWeek = dayBase.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    let sessionCount: number;
    if (isWeekend) {
      sessionCount = weightedPick([0, 1, 2], [0.35, 0.45, 0.2]);
    } else {
      sessionCount = weightedPick([0, 1, 2, 3, 4], [0.05, 0.15, 0.35, 0.35, 0.1]);
    }

    if (dayOffset < 89) {
      const yesterdayHadSessions = sessions.some((s) => {
        const d = new Date(s.started_at);
        d.setHours(0, 0, 0, 0);
        const yesterday = new Date(now);
        yesterday.setHours(0, 0, 0, 0);
        yesterday.setDate(yesterday.getDate() - dayOffset - 1);
        return d.getTime() === yesterday.getTime();
      });
      if (yesterdayHadSessions && Math.random() < 0.8 && sessionCount === 0) {
        sessionCount = randInt(1, 2);
      }
    }

    if (sessionCount === 0) continue;

    const startHour = weightedPick(
      [7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 19, 20, 21],
      [0.08, 0.15, 0.18, 0.12, 0.05, 0.08, 0.12, 0.1, 0.05, 0.03, 0.02, 0.01, 0.01]
    );

    let hour = startHour;

    for (let s = 0; s < sessionCount; s++) {
      const projectWeights = activeProjectsList.map((_, i) =>
        i === 0 ? 1.5 : i === 1 ? 1.3 : 1.0
      );
      const project = weightedPick(activeProjectsList, projectWeights);
      const projectTasks = activeTasksList.filter((t) => t.project_id === project.id);
      const task = projectTasks.length > 0 ? pick(projectTasks) : undefined;

      const focusDuration = randInt(20, 28) * 60;
      const breakDuration = randInt(4, 7) * 60;
      const completed = Math.random() > 0.12;

      const startedAt = new Date(dayBase);
      startedAt.setHours(hour, randInt(0, 59), randInt(0, 59), 0);
      // Sample data must never sit in the future (e.g. seeding early in the morning).
      if (startedAt.getTime() + (focusDuration + breakDuration) * 1000 > now) break;

      sessions.push({
        user_id: userId,
        id: crypto.randomUUID(),
        project_id: project.id,
        task_id: task?.id,
        type: 'focus',
        started_at: startedAt.getTime(),
        ended_at: completed ? startedAt.getTime() + focusDuration * 1000 : undefined,
        duration_seconds: completed ? focusDuration : randInt(5 * 60, focusDuration),
        phase_number: 1,
        completed,
      });

      if (Math.random() > 0.3) {
        const breakStart = new Date(startedAt);
        breakStart.setMinutes(breakStart.getMinutes() + Math.floor(focusDuration / 60));
        sessions.push({
          user_id: userId,
          id: crypto.randomUUID(),
          project_id: project.id,
          task_id: task?.id,
          type: 'short_break',
          started_at: breakStart.getTime(),
          ended_at: breakStart.getTime() + breakDuration * 1000,
          duration_seconds: breakDuration,
          phase_number: 1,
          completed: true,
        });
      }

      if (s % 2 === 1 && s < sessionCount - 1) {
        const longBreakDuration = randInt(12, 18) * 60;
        const longBreakStart = new Date(dayBase);
        longBreakStart.setHours(hour + 1, randInt(0, 59), 0, 0);
        sessions.push({
          user_id: userId,
          id: crypto.randomUUID(),
          project_id: project.id,
          task_id: task?.id,
          type: 'long_break',
          started_at: longBreakStart.getTime(),
          ended_at: longBreakStart.getTime() + longBreakDuration * 1000,
          duration_seconds: longBreakDuration,
          phase_number: 1,
          completed: true,
        });
        hour += 2;
      } else {
        hour += 1 + randInt(0, 1);
      }
    }
  }

  const sessionCol = collection(db, 'users', userId, 'sessions');
  sessions.forEach((s) => ops.push({ ref: doc(sessionCol, s.id), data: stripUndefined(s) }));

  await commitInChunks(ops);
  await seedDefaultsOnly(userId);
  // Demo sessions reach back months, beyond what the app keeps in sync itself.
  await rebuildSummaries(userId);
}

/** Accounts being deleted; never re-seeded for the rest of this page load. */
const deletingUsers = new Set<string>();

/**
 * Make sure the account has the stock templates and a settings document.
 * Only ever creates missing things — it never deletes or overwrites, so a
 * user's own templates (even ones sharing a default's name) and their settings
 * are always safe.
 */
export async function seedDefaultsOnly(userId: string): Promise<void> {
  // The settings listener calls this when it sees the settings doc vanish, which
  // is exactly what happens while an account is being deleted.
  if (deletingUsers.has(userId)) return;
  const db = getFirebaseFirestore();
  const templatesCol = collection(db, 'users', userId, 'templates');
  const settingsRef = doc(db, 'users', userId, 'settings', 'default');
  const [existing, settingsSnap] = await Promise.all([getDocs(templatesCol), getDoc(settingsRef)]);

  const existingIds = new Set(existing.docs.map((d) => d.id));
  const now = Date.now();
  const batch = writeBatch(db);
  let writes = 0;

  // Fixed ids make this idempotent across tabs, devices and retries.
  if (existing.empty) {
    DEFAULT_TEMPLATES.forEach((t, i) => {
      if (existingIds.has(t.id)) return;
      batch.set(doc(templatesCol, t.id), { ...t, user_id: userId, created_at: now + i });
      writes++;
    });
  }

  if (!settingsSnap.exists()) {
    batch.set(settingsRef, DEFAULT_SETTINGS);
    writes++;
  }

  if (writes > 0 && !deletingUsers.has(userId)) await batch.commit();
}

export async function clearUserData(userId: string): Promise<void> {
  const db = getFirebaseFirestore();
  // Templates are kept so the stock ones stay available after a wipe.
  // 'streaks' is a legacy collection from older versions; clear it too.
  const collections = ['projects', 'tasks', 'sessions', 'streaks', 'settings', 'daily'] as const;
  for (const name of collections) {
    const snap = await getDocs(collection(db, 'users', userId, name));
    await commitInChunks(snap.docs.map((d) => ({ ref: d.ref })));
  }
  await seedDefaultsOnly(userId);
  await rebuildSummaries(userId);
}

/** Delete every document the user owns (used when deleting the account). */
export async function deleteAllUserData(userId: string): Promise<void> {
  deletingUsers.add(userId);
  const db = getFirebaseFirestore();
  const collections = [
    'projects',
    'tasks',
    'sessions',
    'streaks',
    'settings',
    'templates',
    'backups',
    'daily',
    'meta',
  ];
  for (const name of collections) {
    const snap = await getDocs(collection(db, 'users', userId, name));
    await commitInChunks(snap.docs.map((d) => ({ ref: d.ref })));
  }
  await commitInChunks([{ ref: doc(db, 'users', userId) }]);
}

export async function seedUserDemoData(userId: string): Promise<void> {
  await clearUserData(userId);
  await seedNewUser(userId, true);
}

/**
 * Demo data for a new sign-up is written in the background after the app has
 * already opened, so a reload or a closed tab can cut it short. A marker in
 * localStorage records the unfinished job; the next launch starts it over
 * (clearing the partial data first, which is safe on a brand-new account).
 */
const DEMO_PENDING_KEY = 'clockwise-demo-pending';
let demoSeedRunning = false;

let demoSeedInFlight: Promise<unknown> = Promise.resolve();

/**
 * Resolves once any demo data still being written (after sign-up, or resumed
 * after a reload) has finished, so a wipe can't be undone by its late writes.
 */
export function demoSeedSettled(): Promise<void> {
  return demoSeedInFlight.then(
    () => undefined,
    () => undefined
  );
}

export async function seedNewUserWithMarker(userId: string, includeDemoData: boolean) {
  if (!includeDemoData) return seedNewUser(userId, false);
  const job = seedNewUserWithMarkerNow(userId);
  demoSeedInFlight = job;
  return job;
}

async function seedNewUserWithMarkerNow(userId: string) {
  demoSeedRunning = true;
  try {
    localStorage.setItem(DEMO_PENDING_KEY, userId);
  } catch {
    /* storage blocked: no resume, same as before */
  }
  try {
    await seedNewUser(userId, true);
    localStorage.removeItem(DEMO_PENDING_KEY);
  } finally {
    demoSeedRunning = false;
  }
}

export async function resumeInterruptedDemoSeed(userId: string): Promise<boolean> {
  let pending: string | null = null;
  try {
    pending = localStorage.getItem(DEMO_PENDING_KEY);
  } catch {
    return false;
  }
  if (pending !== userId || demoSeedRunning || !navigator.onLine) return false;
  demoSeedRunning = true;
  const job = seedUserDemoData(userId);
  demoSeedInFlight = job;
  try {
    await job;
    localStorage.removeItem(DEMO_PENDING_KEY);
    return true;
  } finally {
    demoSeedRunning = false;
  }
}
