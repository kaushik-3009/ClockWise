export type ProjectColor =
  | 'blue'
  | 'teal'
  | 'green'
  | 'purple'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'slate';

export type PhaseType = 'focus' | 'short_break' | 'long_break';

export type TimerStatus = 'idle' | 'running' | 'paused' | 'session_complete';

export type TimerStyle = 'digital' | 'clock_numeric' | 'analog';

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  color: ProjectColor;
  status: 'active' | 'archived';
  created_at: number;
}

export interface Task {
  id: string;
  user_id: string;
  project_id?: string;
  name: string;
  is_completed: boolean;
  created_at: number;
  priority?: 'low' | 'medium' | 'high';
  note?: string;
  estimated_pomodoros?: number;
}

export interface Session {
  id: string;
  user_id: string;
  project_id?: string;
  task_id?: string;
  type: PhaseType;
  started_at: number;
  ended_at?: number;
  duration_seconds: number;
  phase_number: number;
  completed: boolean;
  note?: string;
  /**
   * The first part of a focus phase that was switched to another project or
   * task midway: its time counts, but it isn't a session of its own.
   */
  continued?: boolean;
}

export interface TimerSettings {
  focus_minutes: number;
  short_break_minutes: number;
  long_break_minutes: number;
  phases_per_session: number;
  long_break_after_n: number;
  auto_start: boolean;
  sound_enabled: boolean;
  notifications_enabled: boolean;
  /** Ask the device to keep the screen on while a phase is running (Wake Lock). */
  keep_screen_awake: boolean;
  /** Single-key timer shortcuts (Space/R/S). Can be turned off per WCAG 2.1.4. */
  keyboard_shortcuts: boolean;
  timer_style: TimerStyle;
  accent_color: string;
  ambient_sound: 'off' | 'rain' | 'white' | 'brown' | 'cafe';
  ambient_volume: number;
  weekly_goal_hours: number;
  warn_before_seconds: number;
}

export interface TimerTemplate {
  id: string;
  user_id: string;
  name: string;
  focus_minutes: number;
  short_break_minutes: number;
  long_break_minutes: number;
  phases_per_session: number;
  long_break_after_n: number;
  created_at: number;
}

export interface ExportData {
  version: 1;
  exported_at: string;
  projects: Project[];
  tasks: Task[];
  sessions: Session[];
  templates?: TimerTemplate[];
  settings: TimerSettings | null;
}
