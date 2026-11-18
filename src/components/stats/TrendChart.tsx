import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/time';
import { CartesianChart } from './charts';
import { describeFocus } from '@/lib/chartScale';

interface TrendChartProps {
  data: { day: string; focusSeconds: number }[];
  className?: string;
}

export function TrendChart({ data, className }: TrendChartProps) {
  return (
    <div className={cn('bg-bg-card border border-border-base rounded-md p-5 px-6', className)}>
      <h2 className="text-md font-semibold text-text-base">Last 30 days</h2>
      <p className="text-xs text-text-sub mt-0.5 mb-4">Focus time over the last 30 days</p>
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
        description={describeFocus('Focus time over the last 30 days', data)}
      />
    </div>
  );
}
