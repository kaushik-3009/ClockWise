import { useMemo } from 'react';
import { useSessions } from '@/hooks/useSessions';
import { useDailyTotals } from '@/hooks/useDailyTotals';
import { usePlan } from '@/hooks/usePlan';
import { ProBadge } from '@/components/ui/ProUpsell';
import { focusByDay } from '@/lib/daily';
import { usePageTitle } from '@/hooks/usePageTitle';
import { HeatmapCalendar } from '@/components/stats/HeatmapCalendar';
import { StreakHeroCard } from '@/components/stats/StreakHeroCard';
import { StatsList } from '@/components/stats/StatsList';
import { DeltaBadge } from '@/components/stats/StatCard';
import { ChartSkeleton } from '@/components/ui/Skeleton';
import { formatDuration } from '@/lib/time';
import {
  ACTIVE_DAY_MIN_SECONDS,
  computeActiveDaysThisMonth,
  computeBestMonth,
  computeBestWeekday,
  computePeriodStats,
  dailyFocusSeries,
  deltaPercent,
} from '@/lib/stats';
import { computeCurrentStreak, computeLongestStreak } from '@/lib/streaks';
import { periodFor, previousPeriod } from '@/lib/period';
import { PageFrame } from '@/components/layout/PageFrame';

export function StreaksPage() {
  usePageTitle('Streaks');
  const { sessions, loading: sessionsLoading } = useSessions();
  // All-time figures come from the daily summaries, so they aren't capped by
  // how many sessions are loaded.
  const { daily, loading: dailyLoading, summariesBuilding } = useDailyTotals();
  const loading = sessionsLoading || dailyLoading;
  const { isPro } = usePlan();
  const byDay = useMemo(() => focusByDay(daily), [daily]);
  // The current streak is free; the all-time records are Pro, so free accounts
  // see them for this year only.
  const recordDays = useMemo(() => {
    if (isPro) return byDay;
    const year = String(new Date().getFullYear());
    return new Map([...byDay].filter(([key]) => key.startsWith(year)));
  }, [byDay, isPro]);
  const scope = isPro ? '' : ' this year';

  const currentStreak = useMemo(() => computeCurrentStreak(byDay), [byDay]);
  // A current streak that began last year still counts in full this year.
  const longestStreak = useMemo(
    () => Math.max(computeLongestStreak(recordDays), currentStreak),
    [recordDays, currentStreak]
  );
  // The encouragement compares against the real record, whatever the plan shows.
  const allTimeLongest = useMemo(() => computeLongestStreak(byDay), [byDay]);
  const bestMonth = useMemo(() => computeBestMonth(recordDays), [recordDays]);
  const activeThisMonth = useMemo(() => computeActiveDaysThisMonth(sessions), [sessions]);

  const lastWeek = useMemo(
    () =>
      dailyFocusSeries(sessions, 7).map((d, i, arr) => ({
        label: d.date.toLocaleDateString(undefined, { weekday: 'narrow' }),
        date: d.date.toLocaleDateString(undefined, {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
        }),
        active: d.focusSeconds >= ACTIVE_DAY_MIN_SECONDS,
        isToday: i === arr.length - 1,
      })),
    [sessions]
  );

  const month = useMemo(() => {
    const current = periodFor('month', new Date());
    const previous = previousPeriod('month', current);
    const stats = computePeriodStats(sessions, current.start, current.end);
    const prev = computePeriodStats(sessions, previous.start, previous.end);
    return { stats, delta: deltaPercent(stats.focus_seconds, prev.focus_seconds) };
  }, [sessions]);

  const bestWeekday = useMemo(() => computeBestWeekday(recordDays) ?? '—', [recordDays]);

  if (loading) {
    return (
      <PageFrame>
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-text-base">Streaks</h1>
          <p className="text-sm text-text-sub">
            A day counts when you focus for at least a minute. Build the habit one day at a time.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ChartSkeleton className="min-h-[420px]" />
          <ChartSkeleton />
        </div>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-text-base">Streaks</h1>
        <p className="text-sm text-text-sub">
          A day counts when you focus for at least a minute. Build the habit one day at a time.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="order-2 flex min-w-0 flex-col gap-4 lg:order-1">
          <section className="rounded-lg border border-border-base bg-bg-card p-4 sm:p-5">
            <HeatmapCalendar />
          </section>
        </div>

        <div className="order-1 flex flex-col gap-4 lg:order-2">
          <StreakHeroCard streak={currentStreak} longest={allTimeLongest} lastWeek={lastWeek} />
          <StatsList
            rows={[
              {
                label: `Longest streak${scope}`,
                value: `${longestStreak} ${longestStreak === 1 ? 'day' : 'days'}`,
              },
              {
                label: 'Active days this month',
                value: `${activeThisMonth.active} of ${activeThisMonth.total}`,
              },
              {
                label: 'Focus this month',
                value: formatDuration(month.stats.focus_seconds),
                note: <DeltaBadge delta={month.delta} comparedTo="this point last month" />,
              },
              { label: `Best month${scope}`, value: bestMonth.name },
              {
                label: isPro ? 'Strongest weekday (all time)' : 'Strongest weekday this year',
                value: bestWeekday,
              },
            ]}
          />
          {!isPro && (
            <p className="flex items-center gap-2 px-4 text-xs text-text-sub">
              All-time records and earlier years are in <ProBadge />
            </p>
          )}
          {summariesBuilding && (
            <p className="px-4 text-xs text-text-muted">
              Adding up your older history… all-time figures will update in a moment.
            </p>
          )}
        </div>
      </div>
    </PageFrame>
  );
}
