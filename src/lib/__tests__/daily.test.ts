import { describe, it, expect } from 'vitest';
import { dayFingerprint, focusByDay, parseDayTotals, summarizeSessions, totalsBy } from '../daily';
import { computeCurrentStreak, computeLongestStreak } from '../streaks';
import { computeBestMonth, computeBestWeekday } from '../stats';
import type { Session } from '@/types';

function makeSession(overrides: Partial<Session> = {}): Session {
  return {
    id: 's1',
    user_id: 'u1',
    type: 'focus',
    started_at: new Date('2026-05-30T10:00:00').getTime(),
    duration_seconds: 1500,
    phase_number: 1,
    completed: true,
    ...overrides,
  };
}

describe('summarizeSessions', () => {
  it('totals focus per local day, project and task, ignoring breaks', () => {
    const daily = summarizeSessions([
      makeSession({ project_id: 'p1', task_id: 't1' }),
      makeSession({ project_id: 'p1', duration_seconds: 600, completed: false }),
      makeSession({ type: 'short_break', duration_seconds: 300, project_id: 'p1' }),
      makeSession({ started_at: new Date('2026-05-31T09:00:00').getTime(), project_id: 'p2' }),
    ]);
    expect([...daily.keys()].sort()).toEqual(['2026-05-30', '2026-05-31']);
    const day = daily.get('2026-05-30')!;
    expect(day.focus_seconds).toBe(2100);
    expect(day.focus_sessions).toBe(2);
    expect(day.completed_focus).toBe(1);
    expect(day.projects).toEqual({ p1: { s: 2100, c: 1 } });
    expect(day.tasks).toEqual({ t1: { s: 1500, c: 1 } });

    expect(totalsBy(daily, 'projects').get('p1')).toEqual({ seconds: 2100, completed: 1 });
    expect(totalsBy(daily, 'projects').get('p2')).toEqual({ seconds: 1500, completed: 1 });
  });

  it('round-trips through a stored document unchanged', () => {
    const day = summarizeSessions([makeSession({ project_id: 'p1', task_id: 't1' })]).get(
      '2026-05-30'
    )!;
    const stored = parseDayTotals(JSON.parse(JSON.stringify({ date: '2026-05-30', ...day })));
    expect(dayFingerprint(stored)).toBe(dayFingerprint(day));
  });

  it('treats malformed stored fields as zero', () => {
    const day = parseDayTotals({ focus_seconds: 'x', projects: { p: { s: -5, c: 2 } } });
    expect(day.focus_seconds).toBe(0);
    expect(day.projects).toEqual({ p: { s: 0, c: 2 } });
  });
});

describe('long-range stats from daily totals', () => {
  const byDay = new Map([
    ['2024-01-01', 3600],
    ['2024-01-02', 3600],
    ['2024-01-03', 30], // under a minute: not an active day
    ['2026-05-29', 1200],
    ['2026-05-30', 1200],
    ['2026-05-31', 1200],
  ]);

  it('computes streaks across years without loading sessions', () => {
    expect(computeCurrentStreak(byDay, new Date('2026-05-31T12:00:00'))).toBe(3);
    expect(computeLongestStreak(byDay)).toBe(3);
  });

  it('finds the best month and weekday', () => {
    expect(computeBestMonth(byDay).focusSeconds).toBe(7230);
    // 2024-01-01 is a Monday, 2024-01-02 a Tuesday (3600 each); ties go to the first.
    expect(computeBestWeekday(byDay)).toBe('Monday');
  });

  it('focusByDay drops empty days', () => {
    const daily = summarizeSessions([makeSession({ duration_seconds: 0 })]);
    expect(focusByDay(daily).size).toBe(0);
  });
});
