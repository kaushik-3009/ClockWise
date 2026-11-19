import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';

/** A card shown in place of something that needs Pro. */
export function ProUpsell({
  title,
  body,
  className,
}: {
  title: string;
  body: string;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'flex flex-col items-center gap-3 rounded-2xl border border-border-base bg-bg-card px-6 py-10 text-center',
        className
      )}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-light text-brand-text">
        <Sparkles className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 className="text-lg font-semibold text-text-base">{title}</h2>
      <p className="max-w-md text-sm text-text-sub">{body}</p>
      <Link to="/upgrade" className="btn-primary mt-1">
        See ClockWise Pro
      </Link>
    </section>
  );
}

/** A small "Pro" label next to something locked; links to the upgrade page. */
export function ProBadge({ label = 'Pro', className }: { label?: string; className?: string }) {
  return (
    <Link
      to="/upgrade"
      className={cn(
        'inline-flex min-h-6 items-center gap-1 rounded-full bg-brand-light px-2 text-xs font-semibold text-brand-text hover:underline',
        className
      )}
    >
      <Sparkles className="h-3 w-3" aria-hidden="true" />
      {label}
    </Link>
  );
}
