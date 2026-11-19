import { useUiStore, resolveTheme } from '@/stores/uiStore';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/time';
import { Donut } from './charts';

interface FocusVsBreakDonutProps {
  focusSeconds: number;
  breakSeconds: number;
  className?: string;
}

export function FocusVsBreakDonut({
  focusSeconds,
  breakSeconds,
  className,
}: FocusVsBreakDonutProps) {
  const theme = resolveTheme(useUiStore((s) => s.theme));
  const total = focusSeconds + breakSeconds;
  const focusPct = total > 0 ? Math.round((focusSeconds / total) * 100) : 0;

  const isDark = theme === 'dark';
  const breakFill = isDark
    ? 'color-mix(in srgb, var(--color-brand) 50%, transparent)'
    : 'color-mix(in srgb, var(--color-brand) 30%, transparent)';

  return (
    <div className={cn('bg-bg-card border border-border-base rounded-lg p-5', className)}>
      <h2 className="text-md font-semibold text-text-base">Focus vs breaks</h2>
      <p className="text-xs text-text-sub mt-0.5 mb-4">Time distribution</p>
      {total === 0 ? (
        <div className="flex h-[220px] items-center justify-center text-sm text-text-muted">
          No time data for this period
        </div>
      ) : (
        <>
          <Donut
            slices={[
              { name: 'Focus', value: focusSeconds, color: 'var(--color-brand)' },
              { name: 'Break', value: breakSeconds, color: breakFill },
            ]}
            description={`Focus ${focusPct}% (${formatDuration(focusSeconds)}), breaks ${100 - focusPct}% (${formatDuration(breakSeconds)}).`}
          >
            <span className="text-2xl font-display font-bold italic text-text-base">
              {focusPct}%
            </span>
            <span className="text-xs text-text-sub">Focus</span>
          </Donut>
          <div className="flex justify-center gap-6 mt-3">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-brand" />
              <span className="text-sm text-text-base font-medium">Focus</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: breakFill }} />
              <span className="text-sm text-text-base font-medium">Break</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
