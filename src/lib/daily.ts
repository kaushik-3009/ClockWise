import { formatDateKey } from './time';
import type { Session } from '@/types';

/**
 * Focus totals for one local calendar day. Long-range views (heatmap, streaks,
 * all-time project totals) read these instead of every session ever recorded:
 * a few years of daily docs are a small fraction of the sessions behind them.
 */
export interface DayTotals {
  focus_seconds: number;
  /** Focus sessions started (finished or not). */
  focus_sessions: number;
  /** Focus sessions that ran to the end. */
  completed_focus: number;
  /** Per project / task: focus seconds (s) and finished focus sessions (c). */
  projects: Record<string, { s: number; c: number }>;
  tasks: Record<string, { s: number; c: number }>;
}

export const emptyDay = (): DayTotals => ({
  focus_seconds: 0,
  focus_sessions: 0,
  completed_focus: 0,
  projects: {},
  tasks: {},
});

function bump(map: Record<string, { s: number; c: number }>, id: string, s: number, c: number) {
  const entry = (map[id] ??= { s: 0, c: 0 });
  entry.s += s;
  entry.c += c;
}

/** Totals per local day (by start time) for the focus sessions given. */
export function summarizeSessions(sessions: Session[]): Map<string, DayTotals> {
  const out = new Map<string, DayTotals>();
  const now = Date.now();
  for (const s of sessions) {
    // Future-dated sessions (clock skew, imports) count once their time comes.
    if (s.type !== 'focus' || s.started_at > now) continue;
    const key = formatDateKey(new Date(s.started_at));
    let day = out.get(key);
    if (!day) out.set(key, (day = emptyDay()));
    const done = s.completed ? 1 : 0;
    day.focus_seconds += s.duration_seconds;
    if (!s.continued) day.focus_sessions += 1;
    day.completed_focus += done;
    if (s.project_id) bump(day.projects, s.project_id, s.duration_seconds, done);
    if (s.task_id) bump(day.tasks, s.task_id, s.duration_seconds, done);
  }
  return out;
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
export const isDateKey = (key: string) => DATE_KEY.test(key);

const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

function parseCounts(v: unknown): Record<string, { s: number; c: number }> {
  const out: Record<string, { s: number; c: number }> = {};
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return out;
  for (const [id, entry] of Object.entries(v as Record<string, unknown>)) {
    if (typeof entry !== 'object' || entry === null) continue;
    const e = entry as Record<string, unknown>;
    out[id] = { s: count(e.s), c: count(e.c) };
  }
  return out;
}

/** Parse a daily summary document; malformed fields count as zero. */
export function parseDayTotals(data: unknown): DayTotals {
  const d = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  return {
    focus_seconds: count(d.focus_seconds),
    focus_sessions: count(d.focus_sessions),
    completed_focus: count(d.completed_focus),
    projects: parseCounts(d.projects),
    tasks: parseCounts(d.tasks),
  };
}

/** Stable string form, for checking whether a stored summary is out of date. */
export function dayFingerprint(day: DayTotals): string {
  const sorted = (m: Record<string, { s: number; c: number }>) =>
    Object.keys(m)
      .sort()
      .map((k) => `${k}:${m[k].s}:${m[k].c}`)
      .join(',');
  return [
    day.focus_seconds,
    day.focus_sessions,
    day.completed_focus,
    sorted(day.projects),
    sorted(day.tasks),
  ].join('|');
}

/** Focus seconds per day key. */
export function focusByDay(daily: Map<string, DayTotals>): Map<string, number> {
  const out = new Map<string, number>();
  for (const [key, day] of daily) if (day.focus_seconds > 0) out.set(key, day.focus_seconds);
  return out;
}

/** All-time totals per project and per task. */
export function totalsBy(
  daily: Map<string, DayTotals>,
  field: 'projects' | 'tasks'
): Map<string, { seconds: number; completed: number }> {
  const out = new Map<string, { seconds: number; completed: number }>();
  for (const day of daily.values()) {
    for (const [id, { s, c }] of Object.entries(day[field])) {
      const entry = out.get(id) ?? { seconds: 0, completed: 0 };
      entry.seconds += s;
      entry.completed += c;
      out.set(id, entry);
    }
  }
  return out;
}
