import { useEffect, useRef, type CSSProperties } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useUiStore } from '@/stores/uiStore';
import { Sidebar } from './Sidebar';
import { BottomNav } from './BottomNav';
import { OfflineBanner } from './OfflineBanner';
import { ToastContainer } from '@/components/ui/Toast';
import { TimerEngine } from '@/components/timer/TimerEngine';

export function AppShell() {
  const location = useLocation();
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const scrollRef = useRef<HTMLElement>(null);

  // <main> is the scroll container, so reset *its* scroll on navigation, and
  // move focus there so keyboard and screen-reader users start at the new page
  // (not on the link they used, which may not even exist on the new page).
  const lastPath = useRef(location.pathname);
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
    // Only on an actual navigation, not the first render (React may run this
    // effect twice on mount in development).
    if (lastPath.current === location.pathname) return;
    lastPath.current = location.pathname;
    if (!document.activeElement?.closest('[role="dialog"]')) {
      scrollRef.current?.focus({ preventScroll: true });
    }
  }, [location.pathname]);

  // When the focused element disappears (archived card, deleted row, a toast's
  // Undo button), browsers drop focus to <body>. Catch that and keep focus in
  // the page.
  useEffect(() => {
    const onFocusOut = (e: FocusEvent) => {
      const lost = e.target as Node;
      if (e.relatedTarget) return;
      requestAnimationFrame(() => {
        if (document.activeElement === document.body && !document.contains(lost)) {
          scrollRef.current?.focus({ preventScroll: true });
        }
      });
    };
    document.addEventListener('focusout', onFocusOut);
    return () => document.removeEventListener('focusout', onFocusOut);
  }, []);

  return (
    <div
      className="flex h-[100dvh] w-full overflow-hidden bg-bg-primary"
      style={{ '--sidebar-width': sidebarCollapsed ? '4rem' : '15rem' } as CSSProperties}
    >
      <TimerEngine />
      <a
        href="#main"
        // Focus <main> directly: following the hash would add a history entry.
        onClick={(e) => {
          e.preventDefault();
          scrollRef.current?.focus();
        }}
        className="sr-only z-[80] rounded-md bg-bg-card px-4 py-2 text-sm font-semibold text-text-base shadow-elevated focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside
        aria-label="Sidebar"
        className={cn(
          'safe-top safe-bottom hidden h-full shrink-0 flex-col overflow-hidden border-r border-border-base bg-bg-sidebar transition-[width] duration-base ease-in-out lg:flex',
          sidebarCollapsed ? 'w-16' : 'w-60'
        )}
      >
        <Sidebar />
      </aside>

      <div className="safe-top safe-x flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <main
          id="main"
          ref={scrollRef}
          tabIndex={-1}
          className="app-scroll relative min-h-0 flex-1 scroll-py-4 overflow-y-auto overflow-x-hidden overscroll-contain outline-none"
        >
          <div className="page min-h-full" key={location.pathname}>
            <Outlet />
          </div>
        </main>
        <BottomNav />
      </div>

      <ToastContainer />
    </div>
  );
}
