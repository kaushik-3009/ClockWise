import { useMemo, useState } from 'react';
import { useToday } from '@/hooks/useToday';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  Timer,
  BarChart3,
  FolderKanban,
  History,
  Flame,
  Lightbulb,
  Layers,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  Settings,
  Sparkles,
  LogOut,
} from 'lucide-react';
import { usePlan } from '@/hooks/usePlan';
import { useAuth } from '@/lib/useAuth';
import { cn } from '@/lib/cn';
import { useUiStore, resolveTheme } from '@/stores/uiStore';
import { useSettings } from '@/hooks/useSettings';
import { useSessions } from '@/hooks/useSessions';
import { computeCurrentWeekFocusSeconds } from '@/lib/stats';
import { formatDuration } from '@/lib/time';
import { SidebarFocusIndicator } from '@/components/layout/SidebarFocusIndicator';
import { Logo } from '@/components/brand/Logo';

const NAV_ITEMS = [
  { path: '/timer', label: 'Timer', icon: Timer },
  { path: '/projects', label: 'Projects', icon: FolderKanban },
  { path: '/statistics', label: 'Statistics', icon: BarChart3 },
  { path: '/history', label: 'History', icon: History },
  { path: '/streaks', label: 'Streaks', icon: Flame },
  { path: '/insights', label: 'Insights', icon: Lightbulb },
  { path: '/templates', label: 'Templates', icon: Layers },
];

const itemClass = (collapsed: boolean, active = false) =>
  cn(
    'flex min-h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-fast [@media(pointer:coarse)]:min-h-11',
    active
      ? 'bg-brand-light font-semibold text-brand-text'
      : 'text-text-sub hover:bg-bg-secondary hover:text-text-base',
    collapsed && 'justify-center'
  );

export function Sidebar() {
  const { sidebarCollapsed: collapsed, toggleSidebar, theme, setTheme } = useUiStore();
  const { settings, loading: settingsLoading } = useSettings();
  // The weekly goal only needs this week; don't make every page load a year of history.
  const { sessions, loading: sessionsLoading } = useSessions(undefined, 8);
  // Until both arrive the numbers would be defaults or zero: show a placeholder.
  const goalReady = !settingsLoading && !sessionsLoading;
  const { logOut } = useAuth();
  const { isPro, paywallEnabled } = usePlan();
  const onTimerPage = useLocation().pathname === '/timer';

  const today = useToday();
  const weekFocusSeconds = useMemo(
    () => computeCurrentWeekFocusSeconds(sessions),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when the day changes
    [sessions, today]
  );
  const goalHours = settings.weekly_goal_hours;
  const goalPct = goalHours > 0 ? Math.min((weekFocusSeconds / 3600 / goalHours) * 100, 100) : 0;
  const isDark = resolveTheme(theme) === 'dark';

  // When collapsed, labels are hidden visually — keep them for assistive tech and tooltips.
  const label = (text: string) =>
    collapsed ? (
      <span className="sr-only">{text}</span>
    ) : (
      <span className="whitespace-nowrap">{text}</span>
    );

  // Collapsed, the items are icons only: show their name next to them on hover
  // and on keyboard focus (a native title tooltip is mouse-only and slow). The
  // sidebar clips overflow, so the tip is positioned against the viewport.
  const [tip, setTip] = useState<{ text: string; top: number } | null>(null);
  const showTip = (e: React.SyntheticEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
    if (!el?.dataset.tip) return setTip(null);
    const rect = el.getBoundingClientRect();
    setTip({ text: el.dataset.tip, top: rect.top + rect.height / 2 });
  };

  return (
    <div
      className="flex h-full flex-col py-4"
      onMouseOver={collapsed ? showTip : undefined}
      onFocus={collapsed ? showTip : undefined}
      onMouseLeave={() => setTip(null)}
      onBlur={() => setTip(null)}
    >
      {collapsed && tip && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-[4.5rem] z-[60] -translate-y-1/2 whitespace-nowrap rounded-md bg-text-base px-2.5 py-1 text-xs font-medium text-bg-primary shadow-elevated"
          style={{ top: tip.top }}
        >
          {tip.text}
        </div>
      )}
      <Link
        to="/timer"
        aria-label="ClockWise — go to the timer"
        className={cn(
          'mx-2 mb-4 flex shrink-0 items-center rounded-md px-2 transition-opacity hover:opacity-80',
          collapsed && 'justify-center px-0'
        )}
      >
        <Logo size="md" withWordmark={!collapsed} />
      </Link>

      {/* On /timer the page has its own picker; the slot stays reserved so the
          nav below doesn't jump when moving between pages. */}
      {!collapsed && (
        <div
          className={onTimerPage ? 'invisible px-4 pb-4' : 'px-4 pb-4'}
          aria-hidden={onTimerPage}
        >
          <SidebarFocusIndicator className="w-full justify-start" />
        </div>
      )}

      {!collapsed && goalHours > 0 && (
        <div className="px-4 pb-4">
          {/* Styled like the goal card on Statistics. */}
          <div className="rounded-lg border border-border-base bg-bg-card p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium text-text-sub">Weekly goal</span>
              <span className="text-xs text-text-sub">
                {goalReady ? `${formatDuration(weekFocusSeconds)} of ${goalHours}h` : '…'}
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-bg-tertiary"
              role="progressbar"
              aria-label="Weekly goal progress"
              aria-valuenow={Math.round(goalPct)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-brand transition-all duration-slow"
                style={{ width: `${goalReady ? goalPct : 0}%` }}
              />
            </div>
          </div>
        </div>
      )}

      <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            data-tip={collapsed ? item.label : undefined}
            className={({ isActive }) => itemClass(collapsed, isActive)}
          >
            <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            {label(item.label)}
          </NavLink>
        ))}
      </nav>

      <div className="flex shrink-0 flex-col gap-0.5 px-2">
        {paywallEnabled && !isPro && (
          <NavLink
            to="/upgrade"
            data-tip={collapsed ? 'Upgrade to Pro' : undefined}
            className={({ isActive }) => itemClass(collapsed, isActive)}
          >
            <Sparkles className="h-5 w-5 shrink-0 text-brand-text" aria-hidden="true" />
            {label('Upgrade to Pro')}
          </NavLink>
        )}
        <NavLink
          to="/settings"
          data-tip={collapsed ? 'Settings' : undefined}
          className={({ isActive }) => itemClass(collapsed, isActive)}
        >
          <Settings className="h-5 w-5 shrink-0" aria-hidden="true" />
          {label('Settings')}
        </NavLink>
        <button
          type="button"
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
          data-tip={collapsed ? (isDark ? 'Light mode' : 'Dark mode') : undefined}
          className={itemClass(collapsed)}
        >
          {isDark ? (
            <Sun className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <Moon className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          {label(isDark ? 'Light mode' : 'Dark mode')}
        </button>
        <button
          type="button"
          onClick={() => void logOut()}
          data-tip={collapsed ? 'Log out' : undefined}
          className={itemClass(collapsed)}
        >
          <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
          {label('Log out')}
        </button>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-expanded={!collapsed}
          data-tip={collapsed ? 'Expand sidebar' : undefined}
          className={itemClass(collapsed)}
        >
          {collapsed ? (
            <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          {label(collapsed ? 'Expand sidebar' : 'Collapse')}
        </button>
      </div>
    </div>
  );
}
