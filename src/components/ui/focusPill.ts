import { cn } from '@/lib/cn';

/**
 * The "I'm focusing on…" pill, shared by the timer page (`md`) and the
 * sidebar (`sm`, 44px on touch screens) so both look the same.
 */
export function focusPillClass(size: 'sm' | 'md', isSet: boolean, className?: string): string {
  return cn(
    'inline-flex items-center gap-2 rounded-pill border border-border-strong bg-bg-secondary',
    'text-sm transition-colors duration-fast hover:border-text-sub',
    isSet ? 'text-text-base' : 'text-text-muted',
    size === 'md' ? 'h-11 px-4 3xl:px-5 3xl:text-base' : 'h-9 px-3 [@media(pointer:coarse)]:h-11',
    className
  );
}
