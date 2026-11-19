import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/time';

interface WeekdayData {
  name: string;
  seconds: number;
}

interface WeekdayChartProps {
  data: WeekdayData[];
  insight?: string;
  className?: string;
}

/** data is Sunday-first (Date#getDay); display Monday-first like the rest of the app. */
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];

export function WeekdayChart({ data, insight, className }: WeekdayChartProps) {
  const max = Math.max(...data.map((d) => d.seconds), 1);
  const shortNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Ties go to the earliest day of the (Monday-first) week, as everywhere else.
  const bestDay = MONDAY_FIRST.reduce(
    (best, i) =>
      data[i].seconds > best.seconds ? { name: shortNames[i], seconds: data[i].seconds } : best,
    { name: '', seconds: 0 }
  );

  return (
    <div
      className={cn('bg-bg-card border border-border-base rounded-lg p-5 flex flex-col', className)}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-md font-semibold text-text-base">Productivity by weekday</h2>
          <p className="text-xs text-text-sub mt-0.5">Focus time across the week</p>
        </div>
      </div>

      {data.every((d) => d.seconds === 0) ? (
        <div className="flex h-[220px] items-center justify-center text-sm text-text-muted">
          No focus data for this period
        </div>
      ) : (
        <>
          <div className="flex min-h-[180px] flex-1 items-end gap-1.5 pt-2 sm:gap-3">
            {MONDAY_FIRST.map((i) => {
              const day = data[i];
              const pct = (day.seconds / max) * 100;
              const isZero = day.seconds === 0;
              return (
                <div
                  key={day.name}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                >
                  <span className="whitespace-nowrap text-xs font-semibold tabular-nums text-text-sub">
                    {isZero ? '–' : formatDuration(day.seconds)}
                  </span>
                  <div className="flex min-h-[120px] w-full flex-1 items-end rounded-md bg-bg-secondary">
                    <div
                      className={cn('w-full rounded-md', isZero ? 'bg-border-base' : 'bg-brand')}
                      style={{ height: isZero ? '4px' : `${Math.max(pct, 4)}%` }}
                    />
                  </div>
                  <span
                    className={cn(
                      'text-sm font-semibold',
                      shortNames[i] === bestDay.name && day.seconds > 0
                        ? 'text-text-base'
                        : 'text-text-sub'
                    )}
                  >
                    {shortNames[i]}
                  </span>
                </div>
              );
            })}
          </div>

          {insight && (
            <div className="mt-4 p-3 rounded-md bg-bg-secondary text-text-sub text-sm font-medium leading-relaxed">
              {insight}
            </div>
          )}
        </>
      )}
    </div>
  );
}
