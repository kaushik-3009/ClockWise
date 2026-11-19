import { cn } from '@/lib/cn';

const CONTENT_WIDTH = {
  wide: undefined,
  medium: 'max-w-[1100px]',
  narrow: 'max-w-[800px]',
} as const;

/**
 * The frame every signed-in page sits in. All pages share the outer width and
 * padding; narrower content (forms, lists) is limited inside it and centred,
 * so it doesn't leave an empty band on the right of wide screens.
 */
export function PageFrame({
  width = 'wide',
  className,
  children,
}: {
  width?: keyof typeof CONTENT_WIDTH;
  /** Classes for the content box (e.g. a flex column with gaps). */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-10 xl:p-12">
      <div className={cn(width !== 'wide' && 'mx-auto', CONTENT_WIDTH[width], className)}>
        {children}
      </div>
    </div>
  );
}
