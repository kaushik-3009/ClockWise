import { cn } from '@/lib/cn';
import { useUiStore, resolveTheme } from '@/stores/uiStore';
import { CartesianChart } from './charts';

interface SessionsChartProps {
  data: { day: string; started: number | null; completed: number | null }[];
  highlightDay?: string;
  subtitle?: string;
  className?: string;
}

export function SessionsChart({ data, highlightDay, subtitle, className }: SessionsChartProps) {
  const theme = resolveTheme(useUiStore((s) => s.theme));
  const isDark = theme === 'dark';
  const secondaryBar = isDark ? 'var(--text-muted)' : 'var(--border-strong)';

  return (
    <div
      className={cn(
        'bg-bg-card border border-border-base rounded-md p-5 px-6 flex flex-col',
        className
      )}
    >
      <h2 className="text-md font-semibold text-text-base">Focus sessions</h2>
      <p className="text-xs text-text-sub mt-0.5 mb-4">{subtitle ?? 'Started vs finished'}</p>
      {data.length === 0 || data.every((d) => !d.started && !d.completed) ? (
        <div className="flex h-[220px] items-center justify-center text-sm text-text-muted">
          No session data for this period
        </div>
      ) : (
        <>
          <CartesianChart
            kind="bar"
            labels={data.map((d) => d.day)}
            series={[
              { name: 'Started', values: data.map((d) => d.started), color: secondaryBar },
              {
                name: 'Finished',
                values: data.map((d) => d.completed),
                color: 'var(--color-brand)',
              },
            ]}
            valueKind="count"
            formatValue={String}
            highlightIndex={
              highlightDay ? data.findIndex((d) => d.day === highlightDay) : undefined
            }
            description={`Focus sessions: ${data.reduce((n, d) => n + (d.started ?? 0), 0)} started, ${data.reduce((n, d) => n + (d.completed ?? 0), 0)} finished.`}
          />
          <div className="flex justify-center gap-6 mt-3">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: secondaryBar }} />
              <span className="text-sm text-text-base font-medium">Started</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-brand" />
              <span className="text-sm text-text-base font-medium">Finished</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
