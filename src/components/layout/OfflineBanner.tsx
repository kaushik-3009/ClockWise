import { useEffect, useState } from 'react';
import { CloudOff, RefreshCw, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useSyncStore } from '@/stores/syncStore';

/** Brief hiccups (a slow first response, a write in flight) shouldn't flash a banner. */
const SHOW_AFTER_MS = 8000;

/** True once `condition` has held continuously for `ms`. */
function useSustained(condition: boolean, ms: number): boolean {
  const [sustained, setSustained] = useState(false);
  useEffect(() => {
    if (!condition) {
      setSustained(false);
      return;
    }
    const timer = window.setTimeout(() => setSustained(true), ms);
    return () => window.clearTimeout(timer);
  }, [condition, ms]);
  return condition && sustained;
}

export function OfflineBanner() {
  const online = useOnlineStatus();
  const serverConnected = useSyncStore((s) => s.serverConnected);
  const pendingWrites = useSyncStore((s) => s.pendingWrites);

  const unreachable = useSustained(online && !serverConnected, SHOW_AFTER_MS);
  const stuckWrites = useSustained(online && serverConnected && pendingWrites > 0, SHOW_AFTER_MS);

  let icon = WifiOff;
  let message: string | null = null;
  if (!online) {
    message = "You're offline. The timer keeps running and changes sync when you reconnect.";
  } else if (unreachable) {
    icon = CloudOff;
    message =
      "Can't reach the ClockWise server. Your changes are saved on this device and will sync when it's back.";
  } else if (stuckWrites) {
    icon = RefreshCw;
    message = `Syncing ${pendingWrites} ${pendingWrites === 1 ? 'change' : 'changes'}…`;
  }

  if (!message) return null;
  const Icon = icon;
  return (
    <div
      role="status"
      className="flex min-h-9 shrink-0 items-center justify-center gap-2 bg-warning/15 px-4 py-1.5 text-center text-xs font-medium text-warning-text"
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {message}
    </div>
  );
}
