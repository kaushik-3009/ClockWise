import { useState, useMemo, useEffect, useRef } from 'react';
import { useTimerStore, elapsedMs, MIN_RECORD_SECONDS } from '@/stores/timerStore';
import {
  timerHold,
  timerPause,
  timerPlay,
  timerReset,
  timerResume,
  timerSetContext,
  timerSkip,
  timerToggle,
} from '@/lib/timerController';
import { useProjects } from '@/hooks/useProjects';
import { useTasks } from '@/hooks/useTasks';
import { useTimerShortcuts } from '@/hooks/useTimerShortcuts';
import { usePageTitle } from '@/hooks/usePageTitle';
import { ModeHeader } from '@/components/timer/ModeHeader';
import { PhaseBadge } from '@/components/timer/PhaseBadge';
import { TimerDisplay } from '@/components/timer/TimerDisplay';
import { TimerControls } from '@/components/timer/TimerControls';
import { FocusingOnBar } from '@/components/timer/FocusingOnBar';
import { TemplateSelector } from '@/components/timer/TemplateSelector';
import { SessionCompleteOverlay } from '@/components/timer/SessionCompleteOverlay';
import { ShortcutsModal } from '@/components/ui/ShortcutsModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { MusicPlayer } from '@/components/timer/MusicPlayer';
import { PROJECT_COLORS } from '@/lib/constants';
import { formatDuration } from '@/lib/time';
import type { TimerStyle } from '@/types';

const STATUS_ANNOUNCEMENT: Record<string, string> = {
  running: 'Timer running',
  paused: 'Timer paused',
  idle: 'Timer ready',
  session_complete: 'Round complete',
};

const PHASE_NAME = { focus: 'Focus', short_break: 'Short break', long_break: 'Long break' };

/**
 * The only part of the page that changes every second, split out so each tick
 * re-renders the dial rather than the whole page (dialogs, music player, ...).
 */
function LiveTimer({ timerStyle }: { timerStyle: TimerStyle }) {
  const phaseType = useTimerStore((s) => s.phase_type);
  const remaining = useTimerStore((s) => s.remaining_seconds);
  const duration = useTimerStore((s) => s.phase_duration_seconds);
  // The wall clock face is the only style that needs the current time.
  const clockNow = useTimerStore((s) => (timerStyle === 'clock_numeric' ? s.clock_now : 0));
  return (
    <div
      role="timer"
      aria-label={`${PHASE_NAME[phaseType]}: ${formatDuration(remaining)} remaining`}
      className="flex items-center justify-center py-1"
    >
      <TimerDisplay
        remainingSeconds={remaining}
        totalSeconds={duration}
        timerStyle={timerStyle}
        clockNow={clockNow}
      />
    </div>
  );
}

export function TimerPage() {
  usePageTitle('Timer');
  const status = useTimerStore((s) => s.status);
  const phaseType = useTimerStore((s) => s.phase_type);
  const phaseNumber = useTimerStore((s) => s.phase_number);
  const totalPhases = useTimerStore((s) => s.total_phases);
  const plan = useTimerStore((s) => s.plan);
  const timerStyle = useTimerStore((s) => s.settings.timer_style);
  const shortcutsEnabled = useTimerStore((s) => s.settings.keyboard_shortcuts);
  const activeProjectId = useTimerStore((s) => s.active_project_id);
  const activeTaskId = useTimerStore((s) => s.active_task_id);
  const sessionFocusSeconds = useTimerStore((s) => s.session_focus_seconds);
  const sessionPhases = useTimerStore((s) => s.session_phases_completed);
  const sessionFinished = useTimerStore((s) => s.session_phases_finished);

  const [showShortcuts, setShowShortcuts] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  // Was the timer running when the reset dialog opened? Then resume on cancel.
  const resumeAfterConfirm = useRef(false);
  const [overlayDismissed, setOverlayDismissed] = useState(false);

  useEffect(() => {
    if (status !== 'session_complete') setOverlayDismissed(false);
  }, [status]);

  const { projects } = useProjects();
  const { allTasks } = useTasks();
  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId),
    [projects, activeProjectId]
  );
  const activeTask = useMemo(
    () => allTasks.find((t) => t.id === activeTaskId),
    [allTasks, activeTaskId]
  );

  const displayName = activeTask
    ? `${activeProject?.name ?? 'No project'} · ${activeTask.name}`
    : activeProject?.name;
  const displayColor = activeProject ? PROJECT_COLORS[activeProject.color] : undefined;

  // Resetting throws away the phase in progress; ask first when there's real work in it.
  const requestReset = () => {
    const s = useTimerStore.getState();
    const seconds = elapsedMs(s, Date.now()) / 1000;
    if ((s.status === 'running' || s.status === 'paused') && seconds >= MIN_RECORD_SECONDS) {
      // Hold the timer while asking, so the phase can't finish behind the dialog.
      resumeAfterConfirm.current = timerHold();
      setConfirmReset(true);
    } else {
      timerReset();
    }
  };

  useTimerShortcuts({
    enabled: shortcutsEnabled,
    onToggle: timerToggle,
    onReset: requestReset,
    onSkip: timerSkip,
    onPause: () => {
      if (useTimerStore.getState().status === 'running') timerPause();
    },
    onHelp: () => setShowShortcuts((v) => !v),
  });

  const nextPhase = status === 'session_complete' ? undefined : plan[phaseNumber];

  return (
    // Short landscape screens (phones on their side) become two columns: mode,
    // chips, phase and the music dock on the left; the timer and its controls on
    // the right. The inner wrapper turns into `display: contents` there, so its
    // two groups and the dock are placed directly on the grid.
    <div className="flex flex-1 flex-col text-center [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:grid-rows-[1fr_auto] [@media(max-height:500px)]:gap-x-6 [@media(max-height:500px)]:px-4">
      <h1 className="sr-only">Timer</h1>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-6 sm:gap-5 lg:gap-6 [@media(max-height:500px)]:contents [@media(min-height:501px)_and_(max-height:740px)]:gap-3 [@media(min-height:501px)_and_(max-height:740px)]:py-4">
        <div className="flex w-full min-w-0 flex-col items-center gap-4 sm:gap-5 lg:gap-6 [@media(max-height:500px)]:col-start-1 [@media(max-height:500px)]:row-start-1 [@media(max-height:500px)]:justify-center [@media(max-height:500px)]:gap-3 [@media(max-height:500px)]:pt-3 [@media(min-height:501px)_and_(max-height:740px)]:gap-3">
          <ModeHeader phaseType={phaseType} />

          {/* One row on every width: the chips shrink and truncate instead of wrapping. */}
          <div className="flex w-full min-w-0 items-center justify-center gap-2">
            <FocusingOnBar
              className="min-w-0"
              projectName={displayName}
              projectColor={displayColor}
              onSelectProject={timerSetContext}
              selectedProjectId={activeProjectId}
              selectedTaskId={activeTaskId}
            />
            <TemplateSelector className="min-w-0" />
          </div>

          <PhaseBadge
            current={Math.min(phaseNumber, totalPhases)}
            total={totalPhases}
            next={nextPhase?.type}
          />
        </div>

        <div className="flex min-w-0 flex-col items-center gap-4 sm:gap-5 lg:gap-6 [@media(max-height:500px)]:col-start-2 [@media(max-height:500px)]:row-span-2 [@media(max-height:500px)]:row-start-1 [@media(max-height:500px)]:justify-center [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:py-3 [@media(min-height:501px)_and_(max-height:740px)]:gap-3">
          <LiveTimer timerStyle={timerStyle} />

          {/* Announce state changes only — never the per-second countdown. */}
          <div aria-live="polite" aria-atomic="true" className="sr-only">
            {`${STATUS_ANNOUNCEMENT[status]}. ${PHASE_NAME[phaseType]}, phase ${Math.min(phaseNumber, totalPhases)} of ${totalPhases}.`}
          </div>

          <TimerControls
            status={status}
            onPlay={timerPlay}
            onPause={timerPause}
            onReset={requestReset}
            onSkip={timerSkip}
            canSkip={!(status === 'idle' && phaseNumber === 1 && sessionPhases === 0)}
          />

          {shortcutsEnabled && (
            // Only where there is likely a keyboard: not on touch tablets.
            <div className="hidden flex-wrap items-center justify-center gap-4 text-xs text-text-muted [@media(hover:hover)_and_(min-width:1024px)]:flex">
              {[
                ['Space', 'Play/Pause'],
                ['R', 'Reset'],
                ['S', 'Skip'],
                ['?', 'Shortcuts'],
              ].map(([key, label]) => (
                <span key={key} className="flex items-center gap-1">
                  <kbd className="rounded border border-border-base bg-bg-tertiary px-1.5 py-0.5 font-mono text-xs">
                    {key}
                  </kbd>
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-center px-4 pb-3 pt-2 [@media(max-height:500px)]:col-start-1 [@media(max-height:500px)]:row-start-2 [@media(max-height:500px)]:min-w-0 [@media(max-height:500px)]:px-0">
        <MusicPlayer />
      </div>

      <SessionCompleteOverlay
        open={status === 'session_complete' && !overlayDismissed}
        focusSeconds={sessionFocusSeconds}
        phasesCompleted={sessionFinished}
        totalPhases={totalPhases}
        projectName={activeProject?.name}
        onStartNew={() => timerPlay()}
        onClose={() => {
          setOverlayDismissed(true);
        }}
      />

      <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} />

      <ConfirmDialog
        open={confirmReset}
        onClose={() => {
          setConfirmReset(false);
          if (resumeAfterConfirm.current) timerResume();
          resumeAfterConfirm.current = false;
        }}
        onConfirm={() => {
          resumeAfterConfirm.current = false;
          timerReset();
        }}
        title="Reset the timer?"
        description="The time you’ve spent in this phase will be saved to your history as an unfinished session, and the timer will start again from phase 1."
        confirmLabel="Reset"
      />
    </div>
  );
}
