import { createContext } from 'react';
import type { Project, Session, Task, TimerSettings, TimerTemplate } from '@/types';
import type { DayTotals } from '@/lib/daily';
import type { Entitlement } from '@/lib/plan';

export interface DataContextValue {
  projects: Project[];
  tasks: Task[];
  templates: TimerTemplate[];
  /** Sessions started on or after `sessionsSince` (newest first). */
  sessions: Session[];
  settings: TimerSettings;
  loading: {
    projects: boolean;
    tasks: boolean;
    templates: boolean;
    sessions: boolean;
    settings: boolean;
    daily: boolean;
  };
  /** Set when a listener fails (permissions, missing index, dead IndexedDB). */
  error: string | null;
  sessionsSince: number;
  /** Widen the session window by another six months (History "load older"). */
  loadOlderSessions: () => void;
  /** Widen the session window to start no later than `ms` (never narrows it). */
  ensureSessionsSince: (ms: number) => void;
  /**
   * Focus totals per day for all time: stored daily summaries for older days,
   * the loaded sessions for recent ones. For long-range views.
   */
  dailyTotals: Map<string, DayTotals>;
  /** True while the summaries are first built from the full history (once per account). */
  summariesBuilding: boolean;
  /** Pro granted by the server, if any (see lib/plan.ts). */
  entitlement: Entitlement | null;
}

export const DataContext = createContext<DataContextValue | null>(null);
