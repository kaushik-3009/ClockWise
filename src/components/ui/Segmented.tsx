import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { rovingKeyDown } from '@/lib/roving';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

/**
 * A row of mutually exclusive options (a radio group), styled the same
 * everywhere: 44px segments in an outlined box, the selected one filled.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  fill = false,
  className,
  ...labelling
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Stretch the segments to share the container's width equally. */
  fill?: boolean;
  /** Classes for the group box (e.g. its width or a grid layout on phones). */
  className?: string;
} & ({ 'aria-label': string } | { 'aria-labelledby': string })) {
  return (
    <div
      role="radiogroup"
      {...labelling}
      className={cn('flex overflow-hidden rounded-md border border-border-input', className)}
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onKeyDown={rovingKeyDown}
            onClick={() => onChange(opt.value)}
            className={cn(
              'flex min-h-11 items-center justify-center gap-1.5 text-sm font-medium transition-colors',
              // Stretched segments get their width from the box, so padding is only a minimum.
              fill ? 'flex-1 px-2' : 'px-4',
              selected
                ? 'bg-brand-solid text-white'
                : 'text-text-sub hover:bg-bg-secondary hover:text-text-base'
            )}
          >
            {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
