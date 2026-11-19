import type { PhaseType } from '@/types';

interface ModeHeaderProps {
  phaseType: PhaseType;
  className?: string;
}

const MODE_LABELS: Record<PhaseType, { title: string; subtitle: string }> = {
  focus: { title: 'Focus time', subtitle: 'Stay with it' },
  short_break: { title: 'Short break', subtitle: 'Relax' },
  long_break: { title: 'Long break', subtitle: 'Deep rest' },
};

export function ModeHeader({ phaseType, className = '' }: ModeHeaderProps) {
  const mode = MODE_LABELS[phaseType];

  return (
    <div className={`flex flex-col items-center gap-2 ${className}`}>
      <div className="flex max-w-full items-center gap-4 text-text-base [@media(max-height:500px)]:gap-3">
        <span className="h-px w-8 min-w-3 shrink bg-border-strong sm:w-14" aria-hidden="true" />
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand shadow-[0_0_0_5px_var(--color-brand-alpha)]"
          aria-hidden="true"
        />
        <span className="-mr-[0.18em] whitespace-nowrap text-lg font-bold uppercase tracking-[0.18em] sm:text-xl 3xl:text-2xl [@media(max-height:500px)]:text-lg">
          {mode.title}
        </span>
        {/* Mirrors the dot, so the title sits exactly in the centre. */}
        <span className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
        <span className="h-px w-8 min-w-3 shrink bg-border-strong sm:w-14" aria-hidden="true" />
      </div>
      {/* Always rendered so switching phases doesn't shift the layout. Hidden on short
          screens, where the height is needed for the dial and the controls. */}
      <span className="text-xs font-medium uppercase tracking-[0.12em] text-text-sub 3xl:text-sm [@media(max-height:740px)]:hidden">
        {mode.subtitle}
      </span>
    </div>
  );
}
