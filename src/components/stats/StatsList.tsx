import { cn } from '@/lib/cn';

interface StatRow {
  label: string;
  value: string;
  /** Optional small line under the label (e.g. a comparison). */
  note?: React.ReactNode;
}

interface StatsListProps {
  rows: StatRow[];
  className?: string;
}

export function StatsList({ rows, className }: StatsListProps) {
  return (
    <div
      className={cn('bg-bg-card border border-border-base rounded-lg overflow-hidden', className)}
    >
      <div className="flex flex-col">
        {rows.map((row, i) => (
          <div
            key={row.label}
            className={cn(
              'flex items-center justify-between gap-3 px-4 py-3.5',
              i !== rows.length - 1 && 'border-b border-border-base'
            )}
          >
            {row.note ? (
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-bold text-text-sub">{row.label}</span>
                <span className="text-xs font-semibold">{row.note}</span>
              </span>
            ) : (
              <span className="text-sm font-bold text-text-sub">{row.label}</span>
            )}
            <span className="text-md font-bold text-text-base tabular-nums">{row.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
