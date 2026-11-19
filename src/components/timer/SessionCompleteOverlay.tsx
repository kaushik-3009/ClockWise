import { Trophy } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { formatDuration } from '@/lib/time';

interface SessionCompleteOverlayProps {
  open: boolean;
  onClose: () => void;
  onStartNew: () => void;
  focusSeconds: number;
  phasesCompleted: number;
  totalPhases: number;
  projectName?: string;
}

export function SessionCompleteOverlay({
  open,
  onClose,
  onStartNew,
  focusSeconds,
  phasesCompleted,
  totalPhases,
  projectName,
}: SessionCompleteOverlayProps) {
  const message =
    phasesCompleted === 0
      ? 'Round ended. No phases were finished this time.'
      : phasesCompleted < totalPhases
        ? `Round ended early, with ${phasesCompleted} of ${totalPhases} phases finished.`
        : projectName
          ? `Nice work on ${projectName} — that was a full round.`
          : 'Nice work — that was a full round.';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Round complete"
      className="max-w-[420px]"
      // In the fixed footer, so it stays visible on short (landscape) screens.
      footer={
        <button
          type="button"
          onClick={() => {
            onClose();
            onStartNew();
          }}
          className="h-12 w-full rounded-md bg-brand-solid text-sm font-semibold text-white transition-colors hover:brightness-90"
        >
          Start a new round
        </button>
      }
    >
      <div className="text-center">
        {/* Decorative; dropped on short screens to keep the stats and the CTA in view. */}
        <div className="mb-4 flex justify-center [@media(max-height:500px)]:hidden">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-alpha">
            <Trophy className="h-8 w-8 text-brand-text" aria-hidden="true" />
          </div>
        </div>
        <p className="mb-6 text-sm text-text-sub [@media(max-height:500px)]:mb-3">{message}</p>

        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-bg-secondary p-4 [@media(max-height:500px)]:p-3">
            <dd className="font-display text-2xl font-bold italic text-text-base">
              {formatDuration(focusSeconds)}
            </dd>
            <dt className="mt-1 text-xs text-text-sub">Focus time</dt>
          </div>
          <div className="rounded-lg bg-bg-secondary p-4 [@media(max-height:500px)]:p-3">
            <dd className="font-display text-2xl font-bold italic text-text-base">
              {phasesCompleted} of {totalPhases}
            </dd>
            <dt className="mt-1 text-xs text-text-sub">Phases finished</dt>
          </div>
        </dl>
      </div>
    </Modal>
  );
}
