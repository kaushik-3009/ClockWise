import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Brain, Calendar, Lightbulb, Target } from 'lucide-react';
import { WeekdayChart } from '@/components/stats/WeekdayChart';
import { PeriodHeader } from '@/components/stats/PeriodHeader';
import { KpiCard, DeltaBadge } from '@/components/stats/StatCard';
import { ChartSkeleton, Skeleton, StatCardSkeleton } from '@/components/ui/Skeleton';
import { STATS_WINDOW_DAYS, useSessions, windowReaching } from '@/hooks/useSessions';
import { usePlan } from '@/hooks/usePlan';
import { freeStatsCutoff } from '@/lib/plan';
import { ProUpsell } from '@/components/ui/ProUpsell';
import { useDailyTotals } from '@/hooks/useDailyTotals';
import { useProjects } from '@/hooks/useProjects';
import { usePageTitle } from '@/hooks/usePageTitle';
import { comparedToLabel, usePeriod } from '@/lib/period';
import { formatDuration } from '@/lib/time';
import {
  computeBestDay,
  computeConsistency,
  computePeriodStats,
  deltaPercent,
  isFocus,
  projectDistribution,
} from '@/lib/stats';
import { PageFrame } from '@/components/layout/PageFrame';
import { cn } from '@/lib/cn';

const DAYPARTS = [
  { id: 'morning', label: 'Morning', range: '5am–12pm', from: 5, to: 12 },
  { id: 'afternoon', label: 'Afternoon', range: '12–5pm', from: 12, to: 17 },
  { id: 'evening', label: 'Evening', range: '5–10pm', from: 17, to: 22 },
  { id: 'night', label: 'Night', range: '10pm–5am', from: 22, to: 29 },
] as const;

function daypartOf(hour: number) {
  const h = hour < 5 ? hour + 24 : hour;
  return DAYPARTS.find((d) => h >= d.from && h < d.to) ?? DAYPARTS[3];
}

function Recommendation({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Brain;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border-base bg-bg-card p-5">
      <div className="mb-2 flex items-center gap-2">
        <Icon className="h-5 w-5 text-brand-text" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-text-base">{title}</h3>
      </div>
      <p className="text-sm text-text-sub">{children}</p>
    </div>
  );
}

export function InsightsPage() {
  usePageTitle('Insights');
  const nav = usePeriod('month');
  const { period, previous, isCurrent, granularity } = nav;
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
  const { projects } = useProjects();

  const periodFocus = useMemo(
    () =>
      sessions.filter(
        (s) =>
          isFocus(s) &&
          s.started_at >= period.start.getTime() &&
          s.started_at <= period.end.getTime()
      ),
    [sessions, period]
  );

  const stats = useMemo(
    () => computePeriodStats(sessions, period.start, period.end),
    [sessions, period]
  );
  const prevStats = useMemo(
    () => computePeriodStats(sessions, previous.start, previous.end),
    [sessions, previous]
  );
  const consistency = useMemo(
    () => computeConsistency(sessions, period.start, period.end),
    [sessions, period]
  );
  const bestDay = useMemo(
    () => computeBestDay(sessions, period.start, period.end),
    [sessions, period]
  );
  const { daily, loading: dailyLoading } = useDailyTotals();
  const topProject = useMemo(
    () => projectDistribution(sessions, projects, period.start, period.end).items[0],
    [sessions, projects, period]
  );

  const weekdayStats = useMemo(() => {
    const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const totals = names.map(() => 0);
    for (const s of periodFocus) totals[new Date(s.started_at).getDay()] += s.duration_seconds;
    return names.map((name, i) => ({ name, seconds: totals[i] }));
  }, [periodFocus]);

  const dayparts = useMemo(() => {
    const totals = new Map<string, number>(DAYPARTS.map((d) => [d.id, 0]));
    for (const s of periodFocus) {
      const part = daypartOf(new Date(s.started_at).getHours());
      totals.set(part.id, (totals.get(part.id) ?? 0) + s.duration_seconds);
    }
    const max = Math.max(...totals.values(), 1);
    return DAYPARTS.map((d) => ({
      ...d,
      seconds: totals.get(d.id) ?? 0,
      pct: ((totals.get(d.id) ?? 0) / max) * 100,
    }));
  }, [periodFocus]);
  const bestDaypart = [...dayparts].sort((a, b) => b.seconds - a.seconds)[0];

  const longest = useMemo(
    () =>
      periodFocus.reduce<(typeof periodFocus)[number] | null>(
        (best, s) => (!best || s.duration_seconds > best.duration_seconds ? s : best),
        null
      ),
    [periodFocus]
  );

  const comparedTo = comparedToLabel(granularity, isCurrent);

  if (loading || dailyLoading) {
    return (
      <PageFrame>
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-text-base">Insights</h1>
          <p className="text-sm text-text-sub">When and how you focus best.</p>
        </div>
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
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-text-base">Insights</h1>
          <p className="text-sm text-text-sub">When and how you focus best.</p>
        </div>
        <div className="mx-auto flex max-w-lg flex-col items-center py-10 text-center">
          <Lightbulb className="mb-4 h-12 w-12 text-text-muted" aria-hidden="true" />
          <p className="mb-1 text-lg font-medium text-text-base">Insights need a little history</p>
          <p className="mb-5 text-balance text-sm text-text-sub">
            After a few focus sessions you’ll see when you focus best and how consistent you are.
          </p>
          <Link to="/timer" className="btn-primary">
            Start a focus session
          </Link>
        </div>
      </PageFrame>
    );
  }

  const hasPeriodData = periodFocus.length > 0;
  const isDay = granularity === 'day';
  const focusedDays = `${consistency.activeDays} of ${consistency.totalDays} ${consistency.totalDays === 1 ? 'day' : 'days'}`;

  return (
    <PageFrame>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-text-base">Insights</h1>
        <p className="text-sm text-text-sub">When and how you focus best.</p>
      </div>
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
          {!hasPeriodData ? (
            <p className="rounded-lg border border-dashed border-border-base p-8 text-center text-sm text-text-sub">
              No focus sessions in this period. Try another {granularity}.
            </p>
          ) : (
            <>
              <div
                className={cn('mb-6 grid grid-cols-2 gap-3 sm:gap-4', !isDay && 'xl:grid-cols-4')}
              >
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
                {/* Consistency and weekdays say nothing about a single day. */}
                {!isDay && (
                  <KpiCard
                    label="Active days"
                    value={`${consistency.activeDays} of ${consistency.totalDays}`}
                    footnote={
                      <span className="text-text-sub">
                        {consistency.pct}% of days{isCurrent ? ' so far' : ''}
                      </span>
                    }
                  />
                )}
                {!isDay && (
                  <KpiCard
                    label="Strongest weekday"
                    value={bestDay ? bestDay.name : '—'}
                    footnote={
                      <span className="text-text-sub">
                        {bestDay ? `${formatDuration(bestDay.seconds)} focused` : 'No focus yet'}
                      </span>
                    }
                  />
                )}
                <KpiCard
                  label="Longest session"
                  value={longest ? formatDuration(longest.duration_seconds) : '—'}
                  footnote={
                    longest && (
                      <span className="text-text-sub">
                        {isDay ? 'Started ' : 'On '}
                        {new Date(longest.started_at).toLocaleString(
                          undefined,
                          isDay
                            ? { hour: 'numeric', minute: '2-digit' }
                            : { weekday: 'short', month: 'short', day: 'numeric' }
                        )}
                      </span>
                    )
                  }
                />
              </div>

              <div className="mb-6 grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1.55fr_1fr]">
                <WeekdayChart data={weekdayStats} />
                <section className="rounded-lg border border-border-base bg-bg-card p-5">
                  <h2 className="text-md font-semibold text-text-base">Time of day</h2>
                  <p className="mb-4 mt-0.5 text-sm text-text-sub">
                    When your focus sessions start
                  </p>
                  <ul className="flex flex-col gap-3">
                    {dayparts.map((d) => (
                      <li key={d.id}>
                        <div className="mb-1 flex items-baseline justify-between text-sm">
                          <span className="font-semibold text-text-base">
                            {d.label} <span className="font-normal text-text-muted">{d.range}</span>
                          </span>
                          <span className="tabular-nums text-text-sub">
                            {formatDuration(d.seconds)}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-bg-tertiary">
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{ width: `${d.pct}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.12em] text-text-base">
                Suggestions
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Recommendation icon={Brain} title="Your best time">
                  Most of your focus starts in the {bestDaypart.label.toLowerCase()} (
                  {bestDaypart.range}). Protect that window for your hardest work.
                </Recommendation>
                {topProject && (
                  <Recommendation icon={Calendar} title="Where your time went">
                    {topProject.name} took {topProject.pct}% of your focus{' '}
                    {isCurrent ? 'this' : 'that'} {granularity}
                    {topProject.pct >= 70 ? ' — make sure other priorities aren’t slipping.' : '.'}
                  </Recommendation>
                )}
                {!isDay && (
                  <Recommendation icon={Target} title="Consistency">
                    {`You focused on ${focusedDays}. `}
                    {consistency.pct >= 70
                      ? 'That’s a strong habit.'
                      : consistency.pct >= 40
                        ? 'A short session on the quiet days would build momentum.'
                        : 'Try one focus session a day to build the habit.'}
                  </Recommendation>
                )}
              </div>
            </>
          )}
        </>
      )}
    </PageFrame>
  );
}
