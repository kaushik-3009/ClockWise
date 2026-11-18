import { formatDuration } from './time';

const MIN = 60;
const HOUR = 3600;
/** Axis steps for durations, so ticks land on round values (15m, 30m, 1h, …). */
const DURATION_STEPS = [5, 10, 15, 20, 30]
  .map((m) => m * MIN)
  .concat([1, 2, 3, 4, 6, 8, 12, 24].map((h) => h * HOUR));

/** Evenly spaced, round tick values from 0 to at least `max` (about 4 intervals). */
export function niceTicks(max: number, kind: 'duration' | 'count'): number[] {
  if (!(max > 0)) return [0, kind === 'count' ? 1 : 15 * MIN];
  const target = max / 4;
  let step: number;
  if (kind === 'duration') {
    step = DURATION_STEPS.find((s) => s >= target) ?? Math.ceil(target / (24 * HOUR)) * 24 * HOUR;
  } else {
    const magnitude = 10 ** Math.floor(Math.log10(Math.max(target, 1)));
    step = [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= target) ?? 10 * magnitude;
    step = Math.max(1, step);
  }
  const ticks: number[] = [];
  for (let v = 0; v < max + step; v += step) {
    ticks.push(v);
    if (v >= max) break;
  }
  return ticks;
}

/** Axis label for a duration in seconds: "0", "45m", "1h", "1h 20m". */
export function formatAxisDuration(v: number): string {
  if (v === 0) return '0';
  if (v < HOUR) return `${Math.round(v / MIN)}m`;
  const h = Math.floor(v / HOUR);
  const m = Math.round((v % HOUR) / MIN);
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
/** A sentence for screen readers: total, and the busiest point. */
export function describeFocus(title: string, data: { day: string; focusSeconds: number | null }[]) {
  const known = data.filter((d) => d.focusSeconds !== null) as {
    day: string;
    focusSeconds: number;
  }[];
  const total = known.reduce((sum, d) => sum + d.focusSeconds, 0);
  const best = known.reduce((a, b) => (b.focusSeconds > a.focusSeconds ? b : a), known[0]);
  return `${title}: ${formatDuration(total)} in total${
    best && best.focusSeconds > 0
      ? `, most on ${best.day} (${formatDuration(best.focusSeconds)})`
      : ''
  }.`;
}
