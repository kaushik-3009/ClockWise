import { useState } from 'react';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/time';
import { PROJECT_COLORS } from '@/lib/constants';

interface FocusItem {
  /** Unique per row (two projects can share a name). */
  key: string;
  name: string;
  color: string;
  seconds: number;
  pct: number;
}

const VISIBLE_ROWS = 6;

interface FocusDistributionProps {
  items: FocusItem[];
  topNShare?: number;
  weeklyTargetPct?: number;
  className?: string;
}

export function FocusDistribution({
  items,
  topNShare,
  weeklyTargetPct,
  className,
}: FocusDistributionProps) {
  // Long lists stretch the card (and its row neighbour): show the top few.
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? items : items.slice(0, VISIBLE_ROWS);
  if (items.length === 0) {
    return (
      <div className={cn('bg-bg-card border border-border-base rounded-lg p-5', className)}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-md font-semibold text-text-base">Focus distribution</h2>
            <p className="text-xs text-text-sub mt-0.5">Ranked by time</p>
          </div>
        </div>
        <div className="flex h-[220px] items-center justify-center text-sm text-text-muted">
          No project focus data for this period
        </div>
      </div>
    );
  }

  return (
    <div className={cn('bg-bg-card border border-border-base rounded-lg p-5', className)}>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-md font-semibold text-text-base">Focus distribution</h2>
          <p className="text-xs text-text-sub mt-0.5">Ranked by time</p>
        </div>
      </div>

      <div className="flex flex-col gap-3.5">
        {shown.map((item, idx) => {
          const color = PROJECT_COLORS[item.color as keyof typeof PROJECT_COLORS];
          return (
            <div key={item.key}>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-text-muted">
                    {idx + 1}
                  </span>
                  <span className="truncate text-sm font-semibold text-text-base" title={item.name}>
                    {item.name}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-text-sub">
                  {formatDuration(item.seconds)} ·{' '}
                  <span className="text-text-muted">{item.pct}%</span>
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                />
                <div className="h-2.5 w-full rounded-full bg-bg-tertiary overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-slow"
                    style={{ width: `${item.pct}%`, backgroundColor: color }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {items.length > VISIBLE_ROWS && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="-mb-2 mt-2 min-h-11 text-sm font-medium text-brand-text hover:underline"
        >
          {showAll ? 'Show fewer' : `Show all ${items.length}`}
        </button>
      )}

      {/* "Top 2 share" says nothing with two projects or fewer (it's always 100%). */}
      {((topNShare !== undefined && items.length > 2) || weeklyTargetPct !== undefined) && (
        <div className="mt-5 grid auto-cols-fr grid-flow-col gap-3">
          {topNShare !== undefined && items.length > 2 && (
            <div className="rounded-lg border border-border-base bg-bg-secondary p-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-text-sub">
                Top 2 share
              </div>
              <div className="font-display text-2xl font-bold italic leading-none text-text-base">
                {topNShare}%
              </div>
            </div>
          )}
          {weeklyTargetPct !== undefined && (
            <div className="rounded-lg border border-border-base bg-bg-secondary p-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-text-sub">
                Weekly target
              </div>
              <div className="font-display text-2xl font-bold italic leading-none text-text-base">
                {weeklyTargetPct}%
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
