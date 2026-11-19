import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Target } from 'lucide-react';
import { STATS_WINDOW_DAYS, useSessions, windowReaching } from '@/hooks/useSessions';
import { usePlan } from '@/hooks/usePlan';
import { freeStatsCutoff } from '@/lib/plan';
import { ProUpsell } from '@/components/ui/ProUpsell';
import { useProjects } from '@/hooks/useProjects';
import { useSettings } from '@/hooks/useSettings';
import { usePageTitle } from '@/hooks/usePageTitle';
import { comparedToLabel, usePeriod, type Granularity } from '@/lib/period';
import { PeriodHeader } from '@/components/stats/PeriodHeader';
import { KpiCard, DeltaBadge } from '@/components/stats/StatCard';
import { FocusTimeChart } from '@/components/stats/FocusTimeChart';
import { SessionsChart } from '@/components/stats/SessionsChart';
import { FocusVsBreakDonut } from '@/components/stats/FocusVsBreakDonut';
import { FocusDistribution } from '@/components/stats/FocusDistribution';
import { TrendChart } from '@/components/stats/TrendChart';
import { ChartSkeleton, Skeleton, StatCardSkeleton } from '@/components/ui/Skeleton';
import {
  computePeriodStats,
  computeCurrentWeekFocusSeconds,
  dailyFocusSeries,
  deltaPercent,
  isFocus,
  projectDistribution,
} from '@/lib/stats';
import { formatDateKey, formatDuration } from '@/lib/time';
import type { Session } from '@/types';
import { useDailyTotals } from '@/hooks/useDailyTotals';
import { PageFrame } from '@/components/layout/PageFrame';

interface Bucket {
  day: string;
  focusSeconds: number | null;
  started: number | null;
  completed: number | null;
  /** Start of the bucket; buckets in the future are blanked out. */
  at: number;
}

/** Chart buckets: hours for a day, days for a week or month. */
function buildBuckets(sessions: Session[], g: Granularity, start: Date, end: Date): Bucket[] {
  const inRange = sessions.filter(
    (s) => isFocus(s) && s.started_at >= start.getTime() && s.started_at <= end.getTime()
  );
  if (g === 'day') {
    const buckets: Bucket[] = Array.from({ length: 24 }, (_, h) => ({
      day: new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric' }),
      focusSeconds: 0,
      started: 0,
      completed: 0,
      at: new Date(start.getFullYear(), start.getMonth(), start.getDate(), h).getTime(),
    }));
    for (const s of inRange) {
      const b = buckets[new Date(s.started_at).getHours()];
      b.focusSeconds! += s.duration_seconds;
      if (s.continued) continue;
      b.started!++;
      if (s.completed) b.completed!++;
    }
    return blankFuture(buckets);
  }
  const buckets = new Map<string, Bucket>();
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    buckets.set(formatDateKey(d), {
      day:
        g === 'week' ? d.toLocaleDateString(undefined, { weekday: 'short' }) : String(d.getDate()),
      focusSeconds: 0,
      started: 0,
      completed: 0,
      at: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
    });
  }
  for (const s of inRange) {
    const b = buckets.get(formatDateKey(new Date(s.started_at)));
    if (!b) continue;
    b.focusSeconds! += s.duration_seconds;
    if (s.continued) continue;
    b.started!++;
    if (s.completed) b.completed!++;
  }
  return blankFuture([...buckets.values()]);
}

/** Days/hours that haven't happened yet have no value (a gap), not zero. */
function blankFuture(buckets: Bucket[]): Bucket[] {
  const now = Date.now();
  return buckets.map((b) =>
    b.at > now ? { ...b, focusSeconds: null, started: null, completed: null } : b
  );
}

export function StatisticsPage() {
  usePageTitle('Statistics');
  const nav = usePeriod('week');
  const { granularity, period, previous, isCurrent } = nav;

  const { isPro } = usePlan();
  // Free accounts see the last 30 days of past periods: a period wholly
  // older than that shows the Pro upsell, one that straddles it shows only
  // the days inside it (and no comparison with an older period).
  const cutoff = isPro || isCurrent ? null : freeStatsCutoff();
  const locked = cutoff !== null && period.end.getTime() <= cutoff;
  const clippedFrom = cutoff !== null && period.start.getTime() < cutoff ? cutoff : null;
  const hideComparison = cutoff !== null && previous.start.getTime() < cutoff;
  // Paging back to older periods widens the loaded window to reach them.
  const { sessions: allSessions, loading } = useSessions(
    undefined,
    isPro ? windowReaching(previous.start) : STATS_WINDOW_DAYS
  );
  const sessions = useMemo(
    () => (cutoff === null ? allSessions : allSessions.filter((s) => s.started_at >= cutoff)),
    [allSessions, cutoff]
  );
  const { daily, loading: dailyLoading } = useDailyTotals();
  const { projects } = useProjects();
  const { settings } = useSettings();

  const stats = useMemo(
    () => computePeriodStats(sessions, period.start, period.end),
    [sessions, period]
  );
  const prevStats = useMemo(
    () => computePeriodStats(sessions, previous.start, previous.end),
    [sessions, previous]
  );
  const comparedTo = comparedToLabel(granularity, isCurrent);

  const buckets = useMemo(
    () => buildBuckets(sessions, granularity, period.start, period.end),
    [sessions, granularity, period]
  );
  const highlight = useMemo(() => {
    if (!isCurrent) return undefined;
    const now = new Date();
    if (granularity === 'day') return now.toLocaleTimeString(undefined, { hour: 'numeric' });
    if (granularity === 'week') return now.toLocaleDateString(undefined, { weekday: 'short' });
    return String(now.getDate());
  }, [isCurrent, granularity]);

  const distribution = useMemo(
    () => projectDistribution(sessions, projects, period.start, period.end),
    [sessions, projects, period]
  );
  // From the raw seconds, not the rounded percentages (33% + 33% would say 66%).
  const top2Share =
    distribution.total > 0
      ? Math.round(
          (distribution.items.slice(0, 2).reduce((sum, i) => sum + i.seconds, 0) /
            distribution.total) *
            100
        )
      : 0;

  const weekFocus = useMemo(() => computeCurrentWeekFocusSeconds(sessions), [sessions]);
  const goalHours = settings.weekly_goal_hours;
  const goalPct =
    goalHours > 0 ? Math.min(Math.round((weekFocus / 3600 / goalHours) * 100), 100) : 0;

  const trendData = useMemo(
    () =>
      dailyFocusSeries(sessions, 30).map((d) => ({
        day: d.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        focusSeconds: d.focusSeconds,
      })),
    [sessions]
  );

  const completionRate =
    stats.sessions_started > 0
      ? Math.round((stats.sessions_completed / stats.sessions_started) * 100)
      : null;
  const avgSession =
    stats.sessions_started > 0 ? Math.round(stats.focus_seconds / stats.sessions_started) : 0;

  const hasPeriodData =
    stats.sessions_started > 0 || stats.focus_seconds > 0 || stats.break_seconds > 0;

  if (loading || dailyLoading) {
    return (
      <PageFrame>
        <h1 className="mb-6 text-2xl font-semibold text-text-base">Statistics</h1>
        <Skeleton className="mb-6 h-11 w-full" />
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      </PageFrame>
    );
  }

  // Older history (beyond the loaded window) still counts as having history.
  if (allSessions.length === 0 && daily.size === 0) {
    return (
      <PageFrame>
        <h1 className="mb-6 text-2xl font-semibold text-text-base">Statistics</h1>
        <div className="mx-auto flex max-w-lg flex-col items-center py-10 text-center">
          <BarChart3 className="mb-4 h-12 w-12 text-text-muted" aria-hidden="true" />
          <p className="mb-1 text-lg font-medium text-text-base">
            Your statistics will appear here
          </p>
          <p className="mb-5 text-balance text-sm text-text-sub">
            Finish a focus session and you’ll see where your time goes — by day, project and week.
          </p>
          <Link to="/timer" className="btn-primary">
            Start a focus session
          </Link>
        </div>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <h1 className="mb-6 text-2xl font-semibold text-text-base">Statistics</h1>
      <PeriodHeader
        label={nav.label}
        onPrev={nav.prev}
        onNext={nav.next}
        onToday={nav.today}
        isCurrent={isCurrent}
        granularity={granularity}
        onGranularityChange={nav.setGranularity}
      />

      {locked ? (
        <ProUpsell
          title="Older statistics are part of Pro"
          body="The free plan covers the last 30 days. Pro shows every period back to your first session."
        />
      ) : (
        <>
          {clippedFrom !== null && (
            <p className="mb-6 rounded-md border border-border-base bg-bg-secondary px-4 py-3 text-sm text-text-sub">
              Showing{' '}
              {new Date(clippedFrom).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })}{' '}
              onward. Earlier days are part of{' '}
              <Link to="/upgrade" className="font-medium text-brand-text hover:underline">
                Pro
              </Link>
              .
            </p>
          )}
          {goalHours > 0 && (
            <div className="mb-6 flex items-center gap-4 rounded-lg border border-border-base bg-bg-card p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-alpha">
                <Target className="h-5 w-5 text-brand-text" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-sm font-medium text-text-base">This week’s goal</span>
                  <span className="whitespace-nowrap text-xs text-text-sub">
                    {formatDuration(weekFocus)} of {goalHours}h · {goalPct}%
                  </span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-bg-tertiary"
                  role="progressbar"
                  aria-label="Weekly goal progress"
                  aria-valuenow={goalPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-brand transition-all duration-slow"
                    style={{ width: `${goalPct}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <KpiCard
              label="Focus time"
              value={formatDuration(stats.focus_seconds)}
              footnote={
                hideComparison ? undefined : (
                  <DeltaBadge
                    delta={deltaPercent(stats.focus_seconds, prevStats.focus_seconds)}
                    comparedTo={comparedTo}
                  />
                )
              }
            />
            <KpiCard
              label="Focus sessions"
              value={String(stats.sessions_started)}
              footnote={
                hideComparison ? undefined : (
                  <DeltaBadge
                    delta={deltaPercent(stats.sessions_started, prevStats.sessions_started)}
                    comparedTo={comparedTo}
                  />
                )
              }
            />
            <KpiCard
              label="Finished"
              value={completionRate === null ? '—' : `${completionRate}%`}
              footnote={
                <span className="text-text-sub">
                  {stats.sessions_completed} of {stats.sessions_started} ran to the end
                </span>
              }
            />
            <KpiCard
              label="Average session"
              value={avgSession > 0 ? formatDuration(avgSession) : '—'}
              footnote={
                <span className="text-text-sub">
                  {formatDuration(stats.break_seconds)} on breaks
                </span>
              }
            />
          </div>

          {/* The charts are one group: tighter gaps inside it than between page sections. */}
          <div className="flex flex-col gap-4">
            {!hasPeriodData ? (
              // One short note instead of four empty chart cards.
              <p className="rounded-lg border border-dashed border-border-base p-8 text-center text-sm text-text-sub">
                No focus sessions in this period. Try another {granularity}.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                  <FocusTimeChart
                    data={buckets}
                    highlightDay={highlight}
                    subtitle={
                      granularity === 'day' ? 'Focus time by hour started' : 'Focus time per day'
                    }
                  />
                  <FocusVsBreakDonut
                    focusSeconds={stats.focus_seconds}
                    breakSeconds={stats.break_seconds}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                  <SessionsChart
                    data={buckets}
                    highlightDay={highlight}
                    subtitle={
                      granularity === 'day'
                        ? 'Started vs finished, by hour'
                        : 'Started vs finished, per day'
                    }
                  />
                  <FocusDistribution items={distribution.items} topNShare={top2Share} />
                </div>
              </>
            )}

            <TrendChart data={trendData} />
          </div>
        </>
      )}
    </PageFrame>
  );
}
