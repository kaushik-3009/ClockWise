// Small hand-drawn SVG charts. They replace a ~120 KB (gzipped) charting
// library for four simple charts, and give us control over axis ticks, empty
// slices and what screen readers hear.
import { useEffect, useId, useRef, useState } from 'react';
import { formatAxisDuration, niceTicks } from '@/lib/chartScale';

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth || 320);
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width || 320));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

/** Smooth path through points without overshooting (monotone cubic, Fritsch–Carlson). */
function monotonePath(points: [number, number][]): string {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M${points[0][0]},${points[0][1]}`;
  const dx = (i: number) => points[i + 1][0] - points[i][0];
  const slope = (i: number) => (points[i + 1][1] - points[i][1]) / dx(i);
  const m: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(slope(0));
    else if (i === n - 1) m.push(slope(n - 2));
    else {
      const a = slope(i - 1);
      const b = slope(i);
      m.push(
        a * b <= 0
          ? 0
          : (3 * (dx(i - 1) + dx(i))) / ((2 * dx(i) + dx(i - 1)) / a + (dx(i) + 2 * dx(i - 1)) / b)
      );
    }
  }
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx(i) / 3;
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    d += `C${x0 + h},${y0 + m[i] * h},${x1 - h},${y1 - m[i + 1] * h},${x1},${y1}`;
  }
  return d;
}

export interface Series {
  name: string;
  /** null = no data (e.g. a day that hasn't happened yet): drawn as a gap. */
  values: (number | null)[];
  color: string;
}

interface CartesianChartProps {
  kind: 'area' | 'bar';
  labels: string[];
  series: Series[];
  valueKind: 'duration' | 'count';
  formatValue: (v: number) => string;
  /** Index of a label to mark with a dashed line (e.g. today). */
  highlightIndex?: number;
  /** Text for screen readers, in place of the drawing. */
  description: string;
  height?: number;
}

const PAD = { top: 8, right: 8, bottom: 24 };

export function CartesianChart({
  kind,
  labels,
  series,
  valueKind,
  formatValue,
  highlightIndex,
  description,
  height = 220,
}: CartesianChartProps) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const gradientId = `${useId()}-fill`;
  const [hover, setHover] = useState<number | null>(null);

  const n = labels.length;
  const max = Math.max(0, ...series.flatMap((s) => s.values.map((v) => v ?? 0)));
  const ticks = niceTicks(max, valueKind);
  const top = ticks[ticks.length - 1];
  const tickLabel = (t: number) => (valueKind === 'duration' ? formatAxisDuration(t) : String(t));
  // A fixed gutter (room for "1h 20m"), so charts stacked on a page share their
  // plot edges and the same day lines up from one chart to the next.
  const left = 56;
  const plotW = Math.max(1, width - left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;

  // Areas run edge to edge; bars sit in equal bands.
  const band = plotW / Math.max(n, 1);
  const x = (i: number) =>
    kind === 'bar' ? left + band * (i + 0.5) : left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);

  // Thin out x labels so they never overlap: evenly spaced, counted back from
  // the last label (the most recent day), and sized for the longest label.
  const labelW = Math.max(...labels.map((l) => l.length), 1) * 7 + 12;
  const spacing = kind === 'bar' ? band : plotW / Math.max(n - 1, 1);
  // Area charts pin their first and last labels to the edges (start/end
  // aligned), which needs a little more room than centred bar labels.
  const every = Math.max(1, Math.ceil((labelW * (kind === 'area' ? 1.5 : 1)) / spacing));
  const showLabel = (i: number) => (n - 1 - i) % every === 0;

  const indexAt = (clientX: number, rect: DOMRect) => {
    const px = clientX - rect.left;
    if (kind === 'bar') return Math.min(n - 1, Math.max(0, Math.floor((px - left) / band)));
    return Math.min(n - 1, Math.max(0, Math.round(((px - left) / plotW) * (n - 1))));
  };

  const tooltipX = hover === null ? 0 : x(hover);
  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={description}
        className="block touch-pan-y"
        onPointerMove={(e) => setHover(indexAt(e.clientX, e.currentTarget.getBoundingClientRect()))}
        // A tap on a touch screen (no hover) shows the value too.
        onPointerDown={(e) => setHover(indexAt(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0} />
          </linearGradient>
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={left}
              x2={left + plotW}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--border-color)"
              strokeDasharray="3 3"
            />
            <text
              x={left - 8}
              y={y(t)}
              textAnchor="end"
              dominantBaseline="central"
              fontSize={12}
              fill="var(--text-muted)"
            >
              {tickLabel(t)}
            </text>
          </g>
        ))}

        {labels.map((label, i) =>
          showLabel(i) ? (
            <text
              key={i}
              x={x(i)}
              y={height - 6}
              textAnchor={
                kind === 'area' && i === 0
                  ? 'start'
                  : kind === 'area' && i === n - 1
                    ? 'end'
                    : 'middle'
              }
              fontSize={12}
              fill="var(--text-muted)"
            >
              {label}
            </text>
          ) : null
        )}

        {highlightIndex !== undefined && highlightIndex >= 0 && highlightIndex < n && (
          <line
            x1={x(highlightIndex)}
            x2={x(highlightIndex)}
            y1={PAD.top}
            y2={PAD.top + plotH}
            stroke="var(--text-muted)"
            strokeDasharray="4 4"
          />
        )}

        {kind === 'area' &&
          series.map((s) => {
            // Split into runs of known values so null days leave a gap.
            const runs: [number, number][][] = [];
            s.values.forEach((v, i) => {
              if (v === null) return;
              const prev = i > 0 ? s.values[i - 1] : null;
              if (prev === null || runs.length === 0) runs.push([]);
              runs[runs.length - 1].push([x(i), y(v)]);
            });
            return runs.map((run, r) => {
              const line = monotonePath(run);
              const area = `${line}L${run[run.length - 1][0]},${y(0)}L${run[0][0]},${y(0)}Z`;
              return (
                <g key={`${s.name}-${r}`}>
                  <path d={area} fill={`url(#${gradientId})`} />
                  <path d={line} fill="none" stroke={s.color} strokeWidth={2} />
                </g>
              );
            });
          })}

        {kind === 'bar' &&
          labels.map((_, i) => {
            const groupW = Math.min(band * 0.7, 48);
            const barW = groupW / series.length;
            return series.map((s, si) => {
              const v = s.values[i];
              if (!v) return null;
              const h = Math.max(1, y(0) - y(v));
              const bx = x(i) - groupW / 2 + si * barW + 1;
              const bw = Math.max(1, barW - 2);
              const r = Math.min(4, bw / 2, h);
              return (
                <path
                  key={`${i}-${s.name}`}
                  d={`M${bx},${y(0)}V${y(0) - h + r}Q${bx},${y(0) - h} ${bx + r},${y(0) - h}H${bx + bw - r}Q${bx + bw},${y(0) - h} ${bx + bw},${y(0) - h + r}V${y(0)}Z`}
                  fill={s.color}
                />
              );
            });
          })}

        {hover !== null && kind === 'area' && (
          <line
            x1={tooltipX}
            x2={tooltipX}
            y1={PAD.top}
            y2={PAD.top + plotH}
            stroke="var(--border-strong)"
          />
        )}
      </svg>

      {hover !== null && series.some((s) => s.values[hover] !== null) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 z-10 min-w-[140px] rounded-lg border border-border-base bg-bg-card px-3 py-2 text-xs shadow-modal"
          // Beside the hovered day, not over it, so the value it describes stays visible.
          style={{
            left: tooltipX + 12 + 160 <= width ? tooltipX + 12 : Math.max(0, tooltipX - 12 - 160),
          }}
        >
          <p className="mb-1 font-medium text-text-base">{labels[hover]}</p>
          {series.map((s) => (
            <div key={s.name} className="flex items-center gap-2 py-0.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: s.color }}
              />
              <span className="font-medium text-text-base">{s.name}:</span>
              <span className="ml-auto tabular-nums text-text-sub">
                {formatValue(s.values[hover] ?? 0)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export interface Slice {
  name: string;
  value: number;
  color: string;
}

/** Ring chart. Empty slices aren't drawn (no hairline sliver for a 0% share). */
export function Donut({
  slices,
  size = 200,
  thickness = 20,
  description,
  children,
}: {
  slices: Slice[];
  size?: number;
  thickness?: number;
  description: string;
  children?: React.ReactNode;
}) {
  const visible = slices.filter((s) => s.value > 0);
  const total = visible.reduce((sum, s) => sum + s.value, 0);
  const r = size / 2 - 20;
  const c = size / 2;
  const gap = visible.length > 1 ? 0.04 : 0; // radians between slices
  let angle = -Math.PI / 2;

  const point = (a: number) => `${c + r * Math.cos(a)},${c + r * Math.sin(a)}`;

  return (
    <div className="relative flex justify-center" style={{ height: size }}>
      <svg width={size} height={size} role="img" aria-label={description}>
        {total > 0 &&
          visible.map((s) => {
            const sweep = (s.value / total) * Math.PI * 2;
            const start = angle + gap / 2;
            const end = angle + sweep - gap / 2;
            angle += sweep;
            if (visible.length === 1) {
              return (
                <circle
                  key={s.name}
                  cx={c}
                  cy={c}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={thickness}
                />
              );
            }
            const large = end - start > Math.PI ? 1 : 0;
            return (
              <path
                key={s.name}
                d={`M${point(start)}A${r},${r} 0 ${large} 1 ${point(Math.max(end, start + 0.001))}`}
                fill="none"
                stroke={s.color}
                strokeWidth={thickness}
              />
            );
          })}
      </svg>
      {children && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          {children}
        </div>
      )}
    </div>
  );
}
