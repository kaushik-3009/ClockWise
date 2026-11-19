import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Segmented } from '@/components/ui/Segmented';
import { cn } from '@/lib/cn';
import type { Granularity } from '@/lib/period';

interface PeriodHeaderProps {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  onToday?: () => void;
  /** Hide "Today" when the current period is already shown. */
  isCurrent?: boolean;
  granularity: Granularity;
  onGranularityChange: (g: Granularity) => void;
  className?: string;
}

const OPTIONS: { value: Granularity; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
];

const TODAY_LABEL: Record<Granularity, string> = {
  day: 'Today',
  week: 'This week',
  month: 'This month',
};

export function PeriodHeader({
  label,
  onPrev,
  onNext,
  onToday,
  isCurrent,
  granularity,
  onGranularityChange,
  className,
}: PeriodHeaderProps) {
  return (
    <div className={cn('mb-6 flex flex-wrap items-center justify-between gap-3', className)}>
      {/* Phones: each group takes a full row (navigator spread out, periods as equal thirds). */}
      <div className="flex w-full min-w-0 items-center gap-1 sm:w-auto">
        <button
          type="button"
          onClick={onPrev}
          className="flex h-11 w-11 items-center sm:-ml-3 justify-center rounded-md text-text-sub transition-colors hover:bg-bg-secondary hover:text-text-base"
          aria-label={`Previous ${granularity}`}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span
          className="min-w-[9.5rem] flex-1 text-center text-sm font-semibold text-text-base sm:flex-none"
          aria-live="polite"
        >
          {label}
        </span>
        <button
          type="button"
          onClick={onNext}
          disabled={isCurrent}
          className="flex h-11 w-11 items-center justify-center rounded-md text-text-sub transition-colors hover:bg-bg-secondary hover:text-text-base disabled:opacity-30 disabled:hover:bg-transparent"
          aria-label={`Next ${granularity}`}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
        {onToday && !isCurrent && (
          <button
            type="button"
            onClick={onToday}
            className="min-h-11 rounded-md px-2 text-sm font-medium text-brand-text transition-colors hover:bg-brand-alpha"
          >
            {TODAY_LABEL[granularity]}
          </button>
        )}
      </div>

      {/* Phones: the periods take a full row as equal thirds. */}
      <Segmented
        aria-label="Period"
        options={OPTIONS}
        value={granularity}
        onChange={onGranularityChange}
        className="grid w-full grid-cols-3 sm:flex sm:w-auto"
      />
    </div>
  );
}
