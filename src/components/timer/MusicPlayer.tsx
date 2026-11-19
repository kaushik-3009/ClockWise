import { useEffect, useRef, useState } from 'react';
import { rovingKeyDown } from '@/lib/roving';
import {
  ChevronUp,
  Lock,
  CloudRain,
  Coffee,
  Music2,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Waves,
  Wind,
} from 'lucide-react';
import { useSettings } from '@/hooks/useSettings';
import { Link } from 'react-router-dom';
import { usePlan } from '@/hooks/usePlan';
import { ambientAllowed } from '@/lib/plan';
import { useTimerStore } from '@/stores/timerStore';
import { useLofiStore, LOFI_STATIONS } from '@/stores/lofiStore';
import { playAmbient, setAmbientVolume, stopAmbient } from '@/lib/ambient';
import { cn } from '@/lib/cn';
import type { TimerSettings } from '@/types';

type Ambient = Exclude<TimerSettings['ambient_sound'], 'off'>;

const AMBIENT_OPTIONS: { value: Ambient; label: string; icon: typeof CloudRain }[] = [
  { value: 'rain', label: 'Rain', icon: CloudRain },
  { value: 'cafe', label: 'Café murmur', icon: Coffee },
  { value: 'white', label: 'White noise', icon: Wind },
  { value: 'brown', label: 'Brown noise', icon: Waves },
];

// Bar heights (px) + stagger delays for the rhythm visualizer.
const RHYTHM_BARS = [
  { height: 6, delay: '0s' },
  { height: 12, delay: '0.18s' },
  { height: 9, delay: '0.36s' },
  { height: 13, delay: '0.54s' },
  { height: 7, delay: '0.27s' },
];

function RhythmVisualizer({ active, className = '' }: { active: boolean; className?: string }) {
  return (
    <div className={`inline-flex h-[13px] items-end gap-[3px] ${className}`} aria-hidden="true">
      {RHYTHM_BARS.map((bar, i) => (
        <span
          key={i}
          className={`w-[3px] rounded-full bg-brand ${active ? 'rhythm-bar' : ''}`}
          style={{
            height: active ? bar.height : 4,
            animationDelay: bar.delay,
            opacity: active ? undefined : 0.35,
          }}
        />
      ))}
    </div>
  );
}

const iconButton =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-sub transition-colors hover:bg-bg-secondary hover:text-text-base';

export function MusicPlayer() {
  const { settings, saveSettings } = useSettings();
  const { isPro } = usePlan();
  // Lets toasts sit above the dock on phones (see .toast-region in index.css).
  useEffect(() => {
    document.documentElement.classList.add('has-music-dock');
    return () => document.documentElement.classList.remove('has-music-dock');
  }, []);
  const timerRunning = useTimerStore((s) => s.status === 'running');
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'lofi' | 'ambient'>('lofi');
  const panelRef = useRef<HTMLDivElement>(null);
  // The panel opens below the dock, which sits at the bottom of the page: on
  // short phones it would open below the fold, so bring it into view.
  useEffect(() => {
    if (!open || window.matchMedia?.('(min-width: 1024px)').matches) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    panelRef.current?.scrollIntoView?.({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [open]);
  const [ambientVolume, setLocalVolume] = useState(settings.ambient_volume);
  const saveTimer = useRef<number | null>(null);
  const previewTimer = useRef<number | null>(null);

  const { stationIdx, playing, loading, volume, error, toggle, changeStation, setVolume } =
    useLofiStore();

  useEffect(() => setLocalVolume(settings.ambient_volume), [settings.ambient_volume]);
  // A volume change still waiting to be saved is saved on unmount, not dropped.
  const pendingVolume = useRef<number | null>(null);
  const saveRef = useRef(saveSettings);
  useEffect(() => {
    saveRef.current = saveSettings;
  }, [saveSettings]);
  useEffect(
    () => () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      if (previewTimer.current) window.clearTimeout(previewTimer.current);
      if (pendingVolume.current !== null)
        saveRef.current({ ambient_volume: pendingVolume.current });
    },
    []
  );

  const station = LOFI_STATIONS[stationIdx];
  // A saved Pro soundscape doesn't play on the free plan: show it as off.
  const ambientInUse = ambientAllowed(isPro, settings.ambient_sound)
    ? settings.ambient_sound
    : 'off';
  const isAmbientOn = ambientInUse !== 'off';
  const ambientAudible = isAmbientOn && timerRunning;
  const isActive = playing || ambientAudible;

  const selectAmbient = (value: TimerSettings['ambient_sound']) => {
    saveSettings({ ambient_sound: value });
    if (previewTimer.current) window.clearTimeout(previewTimer.current);
    if (value === 'off' || timerRunning) return;
    // Soundscapes play while the timer runs; give a short preview otherwise.
    // Started after the engine has reacted to the settings change.
    previewTimer.current = window.setTimeout(() => {
      playAmbient(value, ambientVolume);
      previewTimer.current = window.setTimeout(() => {
        if (useTimerStore.getState().status !== 'running') stopAmbient();
      }, 4000);
    }, 50);
  };

  const changeAmbientVolume = (vol: number) => {
    setLocalVolume(vol);
    setAmbientVolume(vol);
    // Save once the user stops dragging rather than on every input event.
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    pendingVolume.current = vol;
    saveTimer.current = window.setTimeout(() => {
      pendingVolume.current = null;
      saveSettings({ ambient_volume: vol });
    }, 500);
  };

  const ambientLabel = AMBIENT_OPTIONS.find((o) => o.value === ambientInUse)?.label;
  const title = tab === 'lofi' || !isAmbientOn ? station.name : ambientLabel;
  const subtitle =
    tab === 'lofi' || !isAmbientOn
      ? error
        ? 'Not available right now'
        : `${station.sub} · live stream`
      : timerRunning
        ? 'Soundscape · playing'
        : 'Soundscape · plays while the timer runs';

  return (
    <div className="w-full max-w-[740px]">
      <div className="animate-[dock-enter_350ms_ease_both] overflow-hidden rounded-lg border border-border-base bg-bg-card shadow-elevated">
        <div className="flex items-center gap-1 px-2 py-1.5">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="music-panel"
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md py-1 pl-1 pr-2 text-left"
          >
            <span
              className={cn(
                'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition-colors',
                isActive ? 'bg-brand-solid text-white' : 'bg-bg-secondary text-text-muted'
              )}
            >
              {isActive && (
                <span className="absolute inset-0 animate-[soft-pulse_2.2s_ease-in-out_infinite] rounded-md bg-brand opacity-40" />
              )}
              <Music2 className="relative h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-text-base">{title}</span>
                {isActive && <RhythmVisualizer active className="shrink-0" />}
              </span>
              <span className="block truncate text-xs text-text-muted">{subtitle}</span>
            </span>
            <ChevronUp
              className={cn(
                'h-4 w-4 shrink-0 text-text-muted transition-transform',
                open && 'rotate-180'
              )}
              aria-hidden="true"
            />
            <span className="sr-only">{open ? 'Hide sound options' : 'Show sound options'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              changeStation((stationIdx - 1 + LOFI_STATIONS.length) % LOFI_STATIONS.length)
            }
            className={cn(iconButton, 'hidden sm:flex phone-l:hidden')}
            aria-label="Previous station"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void toggle()}
            disabled={loading}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-solid text-white shadow-sm hover:brightness-90 disabled:opacity-60"
            aria-label={playing ? 'Pause music' : 'Play music'}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => changeStation((stationIdx + 1) % LOFI_STATIONS.length)}
            className={cn(iconButton, 'hidden sm:flex phone-l:hidden')}
            aria-label="Next station"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        <div
          ref={panelRef}
          id="music-panel"
          hidden={!open}
          className="themed-scroll max-h-[45dvh] overflow-y-auto border-t border-border-base p-3 sm:p-4"
        >
          <div
            role="tablist"
            aria-label="Sound source"
            className="mb-3 flex rounded-full bg-bg-secondary p-0.5"
          >
            {(
              [
                ['lofi', 'Lofi radio'],
                ['ambient', 'Soundscapes'],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                tabIndex={tab === t ? 0 : -1}
                onKeyDown={rovingKeyDown}
                onClick={() => setTab(t)}
                className={cn(
                  'min-h-11 flex-1 rounded-full text-sm font-medium transition-colors',
                  tab === t ? 'bg-brand-solid text-white' : 'text-text-sub hover:text-text-base'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'lofi' ? (
            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-3 text-xs text-text-sub">
                Volume
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="h-11 w-full accent-brand"
                />
              </label>
              {error && (
                <p role="alert" className="text-xs text-error-text">
                  {error}
                </p>
              )}
              <div className="flex flex-col gap-0.5">
                {LOFI_STATIONS.map((s, idx) => {
                  const isCurrent = idx === stationIdx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => changeStation(idx)}
                      aria-current={isCurrent}
                      className={cn(
                        'flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm transition-colors',
                        isCurrent
                          ? 'bg-brand-alpha font-medium text-brand-text'
                          : 'text-text-base hover:bg-bg-secondary'
                      )}
                    >
                      {isCurrent && playing ? (
                        <RhythmVisualizer active className="w-4 shrink-0" />
                      ) : (
                        <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{s.name}</span>
                      <span className="ml-auto text-xs text-text-muted">{s.sub}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-xs text-text-muted">
                Soundscapes play while the timer is running and stop when you pause.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => selectAmbient('off')}
                  aria-pressed={!isAmbientOn}
                  className={cn(
                    'col-span-2 min-h-11 rounded-lg border text-sm font-medium transition-colors',
                    !isAmbientOn
                      ? 'border-brand bg-brand-alpha text-brand-text'
                      : 'border-border-base text-text-sub hover:bg-bg-secondary'
                  )}
                >
                  Off
                </button>
                {AMBIENT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const on = ambientInUse === opt.value;
                  if (!ambientAllowed(isPro, opt.value)) {
                    return (
                      <Link
                        key={opt.value}
                        to="/upgrade"
                        aria-label={`${opt.label} (Pro)`}
                        className="flex min-h-11 items-center gap-2 rounded-lg border border-dashed border-border-base px-3 text-sm font-medium text-text-sub transition-colors hover:bg-bg-secondary"
                      >
                        <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {opt.label}
                        <span className="ml-auto text-xs font-semibold text-brand-text">Pro</span>
                      </Link>
                    );
                  }
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => selectAmbient(opt.value)}
                      aria-pressed={on}
                      className={cn(
                        'flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors',
                        on
                          ? 'border-brand bg-brand-alpha text-brand-text'
                          : 'border-border-base text-text-base hover:bg-bg-secondary'
                      )}
                    >
                      {on && ambientAudible ? (
                        <RhythmVisualizer active className="w-4 shrink-0" />
                      ) : (
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {isAmbientOn && (
                <label className="flex items-center gap-3 text-xs text-text-sub">
                  Volume
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={ambientVolume}
                    onChange={(e) => changeAmbientVolume(Number(e.target.value))}
                    className="h-11 w-full accent-brand"
                  />
                </label>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
