import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/time';
import { CartesianChart } from './charts';
import { describeFocus } from '@/lib/chartScale';

interface FocusTimeChartProps {
  data: { day: string; focusSeconds: number | null }[];
  highlightDay?: string;
  subtitle?: string;
  className?: string;
}

export function FocusTimeChart({ data, highlightDay, subtitle, className }: FocusTimeChartProps) {
  return (
    <div className={cn('bg-bg-card border border-border-base rounded-md p-5 px-6', className)}>
      <h2 className="text-md font-semibold text-text-base">Focus time</h2>
      <p className="text-xs text-text-sub mt-0.5 mb-4">{subtitle ?? 'Focus time per day'}</p>
      {data.length === 0 || data.every((d) => !d.focusSeconds) ? (
        <div className="flex items-center justify-center h-[220px] text-sm text-text-muted">
          No focus data for this period
        </div>
      ) : (
        <CartesianChart
          kind="area"
          labels={data.map((d) => d.day)}
          series={[
            {
              name: 'Focus time',
              values: data.map((d) => d.focusSeconds),
              color: 'var(--color-brand)',
            },
          ]}
          valueKind="duration"
          formatValue={formatDuration}
          highlightIndex={highlightDay ? data.findIndex((d) => d.day === highlightDay) : undefined}
          description={describeFocus('Focus time', data)}
        />
      )}
    </div>
  );
}
