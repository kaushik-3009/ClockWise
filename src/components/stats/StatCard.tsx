import { cn } from '@/lib/cn';

interface KpiCardProps {
  label: string;
  value: string;
  /** Small caption under the value (e.g. a comparison). */
  footnote?: React.ReactNode;
  /** A smaller tile for summary rows above a list (History). */
  compact?: boolean;
  className?: string;
}

export function KpiCard({ label, value, footnote, compact = false, className }: KpiCardProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-lg border border-border-base bg-bg-card',
        compact ? 'p-4' : 'p-4 sm:p-5',
        className
      )}
    >
      <div className="text-sm font-semibold text-text-sub">{label}</div>
      {/* Pushed to the bottom, so values line up across a row when a label wraps. */}
      <div
        className={cn(
          'mt-auto font-display font-black italic leading-none text-text-base',
          compact ? 'text-2xl sm:text-[28px]' : 'text-3xl sm:text-[34px]'
        )}
      >
        {value}
      </div>
      {footnote && <div className="text-xs font-semibold leading-snug">{footnote}</div>}
    </div>
  );
}

/**
 * Change vs the comparison period. Uses neutral wording/colour for a decrease —
 * a lighter week isn't a failure state — and "new" when there's no baseline.
 */
export function DeltaBadge({ delta, comparedTo }: { delta: number | null; comparedTo: string }) {
  if (delta === null) {
    return <span className="text-text-sub">Nothing to compare with yet</span>;
  }
  if (delta === 0) return <span className="text-text-sub">Same as {comparedTo}</span>;
  const up = delta > 0;
  return (
    <span className={up ? 'text-success-text' : 'text-text-sub'}>
      {up ? '▲' : '▼'} {Math.abs(delta)}% vs {comparedTo}
    </span>
  );
}
