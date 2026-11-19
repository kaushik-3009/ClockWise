import { useMemo, useState } from 'react';
import { rovingKeyDown } from '@/lib/roving';
import { useDailyTotals } from '@/hooks/useDailyTotals';
import { usePlan } from '@/hooks/usePlan';
import { focusByDay } from '@/lib/daily';
import { ACTIVE_DAY_MIN_SECONDS, getHeatmapIntensityLevel, HEATMAP_GREEN } from '@/lib/stats';
import { formatDateKey, formatDuration } from '@/lib/time';

/** "<1m" rather than "0m" for a few seconds of focus, matching History. */
function focusLabel(seconds: number): string {
  return seconds > 0 && seconds < 60 ? '<1m' : formatDuration(seconds);
}

function cellLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
import { cn } from '@/lib/cn';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

interface DayCell {
  date: string;
  focusSeconds: number;
  active: boolean;
  isToday: boolean;
  month: number;
  isPadding: boolean;
  dayOfMonth?: number | null;
}

export function HeatmapCalendar() {
  // Daily summaries cover all time without loading every session.
  const { daily } = useDailyTotals();
  const { isPro } = usePlan();
  const byDay = useMemo(() => focusByDay(daily), [daily]);
  const navigate = useNavigate();
  const [hoveredCell, setHoveredCell] = useState<{
    date: string;
    seconds: number;
    x: number;
    y: number;
  } | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'year'>('month');

  const now = new Date();
  const currentYear = now.getFullYear();
  // Free accounts browse this year; earlier years are Pro.
  const firstYear = useMemo(
    () =>
      isPro
        ? [...byDay.keys()].reduce(
            (min, key) => Math.min(min, Number(key.slice(0, 4))),
            currentYear
          )
        : currentYear,
    [byDay, currentYear, isPro]
  );
  const atFirstMonth =
    currentMonth.getFullYear() === firstYear && currentMonth.getMonth() === 0 && !isPro;
  const years = Array.from({ length: currentYear - firstYear + 1 }, (_, i) => currentYear - i);

  const prevMonth = () => {
    setCurrentMonth((d) => {
      // Always step from the 1st, so Mar 31 → Feb doesn't overflow into March.
      const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
      return prev.getFullYear() < firstYear ? d : prev;
    });
  };
  const nextMonth = () => {
    setCurrentMonth((d) => {
      const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      return next > now ? d : next;
    });
  };
  const setYear = (year: number) => {
    setCurrentMonth(new Date(year, 0, 1));
  };

  const monthLabel = currentMonth.toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  });
  const isCurrentMonth =
    currentMonth.getMonth() === now.getMonth() && currentMonth.getFullYear() === now.getFullYear();

  // ── MONTH VIEW ─────────────────────────────
  const monthGrid = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startDayOfWeek = (firstDayOfMonth.getDay() + 6) % 7; // Monday first

    const padStart = startDayOfWeek;
    const totalCells = padStart + daysInMonth;
    const remainingCells = 42 - totalCells;

    const cells: DayCell[] = [];

    for (let i = 0; i < padStart; i++) {
      cells.push({
        date: '',
        focusSeconds: 0,
        active: false,
        isToday: false,
        month: -1,
        isPadding: true,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const key = formatDateKey(d);
      const focusSeconds = byDay.get(key) ?? 0;
      cells.push({
        date: key,
        focusSeconds,
        active: focusSeconds >= ACTIVE_DAY_MIN_SECONDS,
        isToday: key === formatDateKey(new Date()),
        month: d.getMonth(),
        isPadding: false,
        dayOfMonth: day,
      });
    }

    for (let i = 0; i < remainingCells; i++) {
      cells.push({
        date: '',
        focusSeconds: 0,
        active: false,
        isToday: false,
        month: -1,
        isPadding: true,
      });
    }

    const weeks: DayCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  }, [byDay, currentMonth]);

  // ── YEAR VIEW ──────────────────────────────
  const yearData = useMemo(() => {
    if (viewMode !== 'year') return null;

    const year = currentMonth.getFullYear();

    const jan1 = new Date(year, 0, 1);
    const startDay = (jan1.getDay() + 6) % 7; // rows start on Monday
    const dec31 = new Date(year, 11, 31);
    const daysInYear =
      Math.round((Date.UTC(year, 11, 31) - Date.UTC(year, 0, 1)) / (1000 * 60 * 60 * 24)) + 1;
    void dec31;

    const startPad = startDay;
    const totalCells = startPad + daysInYear;
    const cols = Math.ceil(totalCells / 7);

    // Build columns (weeks): each column = [Sun, Mon, Tue, Wed, Thu, Fri, Sat]
    const columns: DayCell[][] = [];
    for (let ci = 0; ci < cols; ci++) {
      const col: DayCell[] = [];
      for (let ri = 0; ri < 7; ri++) {
        const idx = ci * 7 + ri;
        if (idx < startPad || idx >= startPad + daysInYear) {
          col.push({
            date: '',
            focusSeconds: 0,
            active: false,
            isToday: false,
            month: -1,
            isPadding: true,
          });
        } else {
          const dayIndex = idx - startPad;
          const d = new Date(jan1);
          d.setDate(d.getDate() + dayIndex);
          const key = formatDateKey(d);
          const focusSeconds = byDay.get(key) ?? 0;
          col.push({
            date: key,
            focusSeconds,
            active: focusSeconds >= ACTIVE_DAY_MIN_SECONDS,
            isToday: key === formatDateKey(new Date()),
            month: d.getMonth(),
            isPadding: false,
          });
        }
      }
      columns.push(col);
    }

    // Month labels: which column does each month start in?
    const monthLabels: (string | null)[] = new Array(cols).fill(null);
    for (let m = 0; m < 12; m++) {
      const firstDay = new Date(year, m, 1);
      // Compare calendar dates in UTC so DST shifts can't push a label into the wrong column.
      const dayOfYear = Math.round(
        (Date.UTC(year, m, 1) - Date.UTC(year, 0, 1)) / (1000 * 60 * 60 * 24)
      );
      void firstDay;
      const colIndex = Math.floor((dayOfYear + startPad) / 7);
      monthLabels[colIndex] = MONTH_SHORT[m];
    }

    // Transpose to row-major for flat grid rendering
    // rows[0] = all Sundays, rows[1] = all Mondays, etc.
    const rows: DayCell[][] = [];
    for (let ri = 0; ri < 7; ri++) {
      const row: DayCell[] = [];
      for (let ci = 0; ci < cols; ci++) {
        row.push(columns[ci][ri]);
      }
      rows.push(row);
    }

    return { rows, monthLabels, cols, year };
  }, [byDay, currentMonth, viewMode]);

  const dayNamesShort = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  const handleCellEnter = (
    day: { date: string; focusSeconds: number },
    e: React.SyntheticEvent<HTMLElement>
  ) => {
    if (!day.date) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredCell({
      date: day.date,
      seconds: day.focusSeconds,
      x: rect.left + rect.width / 2,
      y: rect.top,
    });
  };

  const handleCellLeave = () => setHoveredCell(null);

  const handleCellClick = (day: { date: string; isPadding?: boolean }) => {
    if (!day.date || day.isPadding) return;
    navigate(`/history?date=${day.date}`);
  };

  return (
    <div className="relative">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-md font-semibold text-text-base">Activity</h2>
          <p className="text-xs text-text-sub">
            Focus time per day. Tap a day to see its sessions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex overflow-hidden rounded-md border border-border-input"
            role="radiogroup"
            aria-label="Heatmap view"
          >
            <button
              type="button"
              role="radio"
              aria-checked={viewMode === 'month'}
              tabIndex={viewMode === 'month' ? 0 : -1}
              onKeyDown={rovingKeyDown}
              onClick={() => setViewMode('month')}
              className={cn(
                'min-h-11 px-3 text-sm font-medium transition-colors',
                viewMode === 'month'
                  ? 'bg-brand-solid text-white'
                  : 'text-text-sub hover:text-text-base hover:bg-bg-secondary'
              )}
            >
              Month
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={viewMode === 'year'}
              tabIndex={viewMode === 'year' ? 0 : -1}
              onKeyDown={rovingKeyDown}
              onClick={() => setViewMode('year')}
              className={cn(
                'min-h-11 px-3 text-sm font-medium transition-colors',
                viewMode === 'year'
                  ? 'bg-brand-solid text-white'
                  : 'text-text-sub hover:text-text-base hover:bg-bg-secondary'
              )}
            >
              Year
            </button>
          </div>

          <select
            value={currentMonth.getFullYear()}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="Year"
            className="field h-11 w-auto pr-8"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          {viewMode === 'month' && (
            // Its own group, so the arrows stay either side of the month when the header wraps.
            <div className="flex w-full items-center justify-between sm:w-auto">
              <button
                type="button"
                onClick={prevMonth}
                disabled={atFirstMonth}
                className="flex h-11 w-11 items-center justify-center rounded-md text-text-sub transition-colors hover:bg-bg-secondary hover:text-text-base disabled:opacity-40"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="min-w-[8.5rem] text-center text-sm font-medium text-text-base">
                {monthLabel}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                disabled={isCurrentMonth}
                className={cn(
                  'flex h-11 w-11 items-center justify-center rounded-md transition-colors',
                  isCurrentMonth
                    ? 'text-text-muted cursor-not-allowed'
                    : 'text-text-sub hover:text-text-base hover:bg-bg-secondary'
                )}
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {viewMode === 'month' ? (
        /* ── MONTHLY VIEW ─────────────────────── */
        <div className="flex flex-col items-center">
          <div className="grid grid-cols-7 gap-1.5 mb-2 w-full max-w-[480px]">
            {dayNamesShort.map((d, i) => (
              <div key={i} className="text-center text-xs lg:text-xs text-text-muted font-medium">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 w-full max-w-[480px]">
            {monthGrid.flat().map((day, idx) => (
              <button
                key={idx}
                type="button"
                disabled={day.isPadding}
                tabIndex={day.isPadding ? -1 : undefined}
                aria-label={
                  day.isPadding
                    ? undefined
                    : `${cellLabel(day.date)}: ${focusLabel(day.focusSeconds)} focus`
                }
                onMouseEnter={(e) => handleCellEnter(day, e)}
                onMouseLeave={handleCellLeave}
                onFocus={(e) => handleCellEnter(day, e)}
                onBlur={handleCellLeave}
                onClick={() => handleCellClick(day)}
                className={cn(
                  'aspect-square rounded-md transition-all duration-fast flex items-center justify-center text-xs font-semibold',
                  day.isPadding && 'invisible',
                  !day.isPadding && 'cursor-pointer hover:scale-105'
                )}
                style={
                  !day.isPadding
                    ? {
                        backgroundColor: HEATMAP_GREEN[getHeatmapIntensityLevel(day.focusSeconds)],
                      }
                    : undefined
                }
              >
                {!day.isPadding && (
                  <span
                    className={cn(day.isToday && 'font-bold underline')}
                    style={{
                      color: `var(--heatmap-text-${getHeatmapIntensityLevel(day.focusSeconds)})`,
                    }}
                  >
                    {day.dayOfMonth}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* ── YEARLY VIEW ──────────────────────── */
        yearData && (
          <div
            className="w-full overflow-x-auto"
            ref={(el) => {
              // On narrow screens, open scrolled to the current month rather than January.
              if (!el || yearData.year !== now.getFullYear()) return;
              el.scrollLeft = el.scrollWidth * (now.getMonth() / 12) - el.clientWidth / 2;
            }}
          >
            <div className="min-w-[640px]">
              {/* Month labels — matching N-column grid */}
              <div
                className="grid gap-[3px] mb-1"
                style={{ gridTemplateColumns: `repeat(${yearData.cols}, 1fr)` }}
              >
                {yearData.monthLabels.map((label, ci) => (
                  <div key={ci} className="text-center h-4 flex items-end justify-center">
                    {label && (
                      <span
                        className={cn(
                          'text-xs leading-none',
                          label === MONTH_SHORT[now.getMonth()] &&
                            yearData.year === now.getFullYear()
                            ? 'text-brand-text font-semibold'
                            : 'text-text-muted'
                        )}
                      >
                        {label}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* Flat heatmap grid — 7 rows × N cols, all cells are siblings */}
              <div
                className="grid gap-[3px]"
                style={{ gridTemplateColumns: `repeat(${yearData.cols}, 1fr)` }}
              >
                {yearData.rows.flat().map((day, idx) => {
                  const level = day.isPadding ? 0 : getHeatmapIntensityLevel(day.focusSeconds);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={day.isPadding}
                      // 365 tab stops would trap keyboard users; the month view is
                      // the keyboard path, and screen readers can still browse these.
                      tabIndex={-1}
                      aria-label={
                        day.isPadding
                          ? undefined
                          : `${cellLabel(day.date)}: ${focusLabel(day.focusSeconds)} focus`
                      }
                      onMouseEnter={(e) => handleCellEnter(day, e)}
                      onMouseLeave={handleCellLeave}
                      onClick={() => handleCellClick(day)}
                      className={cn(
                        'aspect-square rounded-[2px] transition-all duration-fast',
                        day.isPadding
                          ? 'bg-transparent cursor-default'
                          : 'cursor-pointer hover:scale-125',
                        day.isToday && !day.isPadding && 'ring-1 ring-text-base'
                      )}
                      style={!day.isPadding ? { backgroundColor: HEATMAP_GREEN[level] } : undefined}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        )
      )}

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-4 flex-wrap">
        <span className="text-xs text-text-sub font-medium">Less focus</span>
        <div className="flex items-center gap-1.5">
          {HEATMAP_GREEN.map((color, i) => (
            <div key={i} className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: color }} />
          ))}
        </div>
        <span className="text-xs text-text-sub font-medium">More focus</span>
      </div>

      {/* Tooltip */}
      {hoveredCell && (
        <div
          className="fixed z-50 px-2.5 py-1.5 rounded-md bg-bg-card border border-border-base shadow-modal text-xs pointer-events-none"
          style={{
            left: hoveredCell.x,
            // Clear of the cell, so its own number stays visible.
            top: hoveredCell.y - 56,
            transform: 'translateX(-50%)',
          }}
        >
          <p className="font-medium text-text-base">{cellLabel(hoveredCell.date)}</p>
          <p className="text-text-sub">
            {hoveredCell.seconds > 0 && hoveredCell.seconds < 60
              ? '<1m'
              : formatDuration(hoveredCell.seconds)}{' '}
            focused
          </p>
        </div>
      )}
    </div>
  );
}
