'use client';

import { useState, useCallback, useRef } from 'react';
import { useI18n, DOW, Lang } from '@/lib/i18n';

export interface TimeSlot {
  day: string;   // ISO date "2026-07-03" when dateRange provided, else "Monday"
  start: string; // "HH:MM"
  end: string;   // "HH:MM"
  preference: 'available' | 'prefer_not';
}

/**
 * Expand arbitrary time ranges (e.g. AI output "08:00–13:30") into the 1-hour
 * cells the grid renders ("08:00–09:00", "09:00–10:00", ...). Without this,
 * previously-submitted slots don't show up as filled when editing, because
 * isSelected() only matches exact hour cells.
 *
 * A cell is included only when the range fully covers that hour, so a slot
 * ending 13:30 fills up to 13:00 (we never claim an hour that's half busy).
 */
export function expandSlotsToCells(slots: TimeSlot[]): TimeSlot[] {
  const cells = new Map<string, TimeSlot>();
  for (const slot of slots) {
    const [sh, sm] = slot.start.split(':').map(Number);
    const [eh, em] = slot.end.split(':').map(Number);
    if (Number.isNaN(sh) || Number.isNaN(eh)) continue;
    const startMin = sh * 60 + (sm || 0);
    const endMin = eh * 60 + (em || 0);
    const firstHour = Math.max(8, Math.ceil(startMin / 60));
    const lastHour = Math.min(23, Math.floor(endMin / 60)); // exclusive end
    for (let h = firstHour; h < lastHour; h++) {
      const key = `${slot.day}|${h}`;
      const existing = cells.get(key);
      // available wins over prefer_not when ranges overlap
      if (existing && existing.preference === 'available') continue;
      cells.set(key, {
        day: slot.day,
        start: `${String(h).padStart(2, '0')}:00`,
        end: `${String(h + 1).padStart(2, '0')}:00`,
        preference: slot.preference,
      });
    }
  }
  return Array.from(cells.values());
}

const STATIC_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const STATIC_DAY_ZH = ['週一', '週二', '週三', '週四', '週五', '週六', '週日'];
const DOW_ZH = ['日', '一', '二', '三', '四', '五', '六'];
const HOURS = Array.from({ length: 16 }, (_, i) => i + 8); // 8:00–23:00

interface DateInfo {
  key: string;   // ISO date string or day name
  label: string; // Display label
  sub: string;   // Weekday label
}

interface TimeGridProps {
  value: TimeSlot[];
  onChange?: (slots: TimeSlot[]) => void;
  dateRange?: { from: string; to: string };
  readOnly?: boolean;
}

function getDates(lang: Lang, dateRange?: { from: string; to: string }): DateInfo[] {
  if (!dateRange) {
    return STATIC_DAYS.map((d, i) => ({
      key: d,
      label: lang === 'en' ? DOW.en[(i + 1) % 7] : STATIC_DAY_ZH[i],
      sub: '',
    }));
  }
  const dates: DateInfo[] = [];
  const start = new Date(dateRange.from + 'T00:00:00');
  const end = new Date(dateRange.to + 'T00:00:00');
  const cur = new Date(start);
  while (cur <= end && dates.length < 14) {
    const month = cur.getMonth() + 1;
    const day = cur.getDate();
    const dow = cur.getDay();
    dates.push({
      key: `${cur.getFullYear()}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      label: `${month}/${day}`,
      sub: lang === 'en' ? DOW.en[dow] : DOW_ZH[dow],
    });
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

export default function TimeGrid({ value, onChange = () => {}, dateRange, readOnly = false }: TimeGridProps) {
  const { t, lang } = useI18n();
  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState<'available' | 'prefer_not' | 'clear'>('available');
  const [prefMode, setPrefMode] = useState<'available' | 'prefer_not'>('available');

  const dates = getDates(lang, dateRange);
  const colCount = dates.length;

  function isSelected(dayKey: string, hour: number): 'available' | 'prefer_not' | null {
    const slotStart = `${String(hour).padStart(2, '0')}:00`;
    const slotEnd = `${String(hour + 1).padStart(2, '0')}:00`;
    const found = value.find((s) => s.day === dayKey && s.start === slotStart && s.end === slotEnd);
    return found ? found.preference : null;
  }

  const toggleCell = useCallback(
    (dayKey: string, hour: number, mode?: 'available' | 'prefer_not' | 'clear') => {
      const slotStart = `${String(hour).padStart(2, '0')}:00`;
      const slotEnd = `${String(hour + 1).padStart(2, '0')}:00`;
      const effectiveMode = mode ?? dragMode;
      // Always drop any existing entry for this cell first, then re-add unless we're erasing.
      // (Previously: any cell that already had a value was cleared regardless of drag mode,
      // which meant dragging across already-filled "available" cells while painting new ones
      // would wipe them out instead of keeping them filled.)
      const withoutThisCell = value.filter((s) => !(s.day === dayKey && s.start === slotStart && s.end === slotEnd));
      if (effectiveMode === 'clear') {
        onChange(withoutThisCell);
      } else {
        onChange([...withoutThisCell, { day: dayKey, start: slotStart, end: slotEnd, preference: effectiveMode }]);
      }
    },
    [value, onChange, dragMode],
  );

  // Track the last cell touched during a drag so we don't re-toggle the same
  // cell on every touchmove event.
  const lastCellRef = useRef<string | null>(null);
  // dragMode via state is async — touchmove can fire before the re-render, so
  // mirror it in a ref for the touch path.
  const dragModeRef = useRef<'available' | 'prefer_not' | 'clear'>('available');
  const gridScrollerRef = useRef<HTMLDivElement>(null);
  const touchGestureRef = useRef<{
    dayKey: string;
    hour: number;
    startX: number;
    startY: number;
    startScrollLeft: number;
    direction: 'pending' | 'horizontal' | 'paint';
  } | null>(null);

  function startDrag(dayKey: string, hour: number) {
    const existing = isSelected(dayKey, hour);
    const mode = existing ? 'clear' : prefMode;
    setDragMode(mode);
    dragModeRef.current = mode;
    setIsDragging(true);
    lastCellRef.current = `${dayKey}|${hour}`;
    toggleCell(dayKey, hour, mode);
  }

  function handleMouseEnter(dayKey: string, hour: number) {
    if (isDragging) toggleCell(dayKey, hour, dragMode);
  }

  function handleMouseUp() {
    setIsDragging(false);
    lastCellRef.current = null;
  }

  function paintCellAt(touch: React.Touch) {
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    const cell = el?.closest('[data-day]') as HTMLElement | null;
    if (!cell) return;
    const dayKey = cell.dataset.day!;
    const hour = Number(cell.dataset.hour);
    const key = `${dayKey}|${hour}`;
    if (lastCellRef.current === key) return;
    lastCellRef.current = key;
    toggleCell(dayKey, hour, dragModeRef.current);
  }

  // A cell supports two distinct touch gestures:
  // - drag mostly up/down to paint time cells (when2meet-style)
  // - drag mostly left/right to reveal dates outside the viewport
  //
  // We handle horizontal scrolling ourselves because touch-action:none is
  // needed to make vertical cell painting reliable on iOS Safari. Previously
  // it also blocked the browser's native horizontal scroll completely.
  function handleTouchStart(e: React.TouchEvent, dayKey: string, hour: number) {
    const touch = e.touches[0];
    const scroller = gridScrollerRef.current;
    if (!touch || !scroller) return;
    touchGestureRef.current = {
      dayKey,
      hour,
      startX: touch.clientX,
      startY: touch.clientY,
      startScrollLeft: scroller.scrollLeft,
      direction: 'pending',
    };
  }

  // Touch drag (when2meet-style): find the cell under the finger and paint it.
  function handleTouchMove(e: React.TouchEvent) {
    const gesture = touchGestureRef.current;
    const touch = e.touches[0];
    if (!gesture || !touch) return;

    const deltaX = touch.clientX - gesture.startX;
    const deltaY = touch.clientY - gesture.startY;
    const threshold = 6;

    if (gesture.direction === 'pending') {
      if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < threshold) return;
      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        gesture.direction = 'horizontal';
      } else {
        gesture.direction = 'paint';
        startDrag(gesture.dayKey, gesture.hour);
      }
    }

    if (gesture.direction === 'horizontal') {
      const scroller = gridScrollerRef.current;
      if (scroller) scroller.scrollLeft = gesture.startScrollLeft - deltaX;
      return;
    }

    paintCellAt(touch);
  }

  function handleTouchEnd() {
    const gesture = touchGestureRef.current;
    // A finger that didn't travel is a normal tap: select just that one cell.
    if (gesture?.direction === 'pending') startDrag(gesture.dayKey, gesture.hour);
    touchGestureRef.current = null;
    handleMouseUp();
  }

  function handleTouchCancel() {
    touchGestureRef.current = null;
    handleMouseUp();
  }

  // ≤7 columns: let the grid fill the container width (no horizontal scroll).
  // Only force a min width for long ranges (8–14 days).
  const minWidth = colCount > 7 ? 48 + colCount * 56 : undefined;

  return (
    <div className="select-none" onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}>
      {/* Mode toggle */}
      {!readOnly && (
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setPrefMode('available')}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
          style={{
            background: prefMode === 'available' ? 'var(--green-bg)' : 'var(--surface)',
            border: `1px solid ${prefMode === 'available' ? 'var(--green-border)' : 'var(--border)'}`,
            color: prefMode === 'available' ? 'var(--green)' : 'var(--text-muted)',
          }}
        >
          {t('grid.can')}
        </button>
        <button
          type="button"
          onClick={() => setPrefMode('prefer_not')}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
          style={{
            background: prefMode === 'prefer_not' ? 'var(--yellow-bg)' : 'var(--surface)',
            border: `1px solid ${prefMode === 'prefer_not' ? 'var(--yellow-border)' : 'var(--border)'}`,
            color: prefMode === 'prefer_not' ? 'var(--yellow)' : 'var(--text-muted)',
          }}
        >
          {t('grid.preferNot')}
        </button>
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="ml-auto px-3 py-1.5 rounded-lg text-xs"
            style={{ color: 'var(--text-muted)', border: '1px solid var(--border)' }}
          >
            {t('grid.clear')}
          </button>
        )}
      </div>
      )}

      {/* The editable grid distinguishes horizontal swipes (scroll dates) from
          vertical drags (paint cells), so off-screen dates remain reachable. */}
      <div
        ref={gridScrollerRef}
        className="overflow-x-auto"
        style={readOnly ? undefined : { touchAction: 'none' }}
        onTouchMove={readOnly ? undefined : handleTouchMove}
        onTouchEnd={readOnly ? undefined : handleTouchEnd}
        onTouchCancel={readOnly ? undefined : handleTouchCancel}
      >
        <div style={minWidth ? { minWidth } : undefined}>
          {/* Header */}
          <div className="grid" style={{ gridTemplateColumns: `48px repeat(${colCount}, 1fr)`, gap: 2 }}>
            <div />
            {dates.map((d) => (
              <div key={d.key} className="text-center text-xs py-1 font-medium leading-tight" style={{ color: 'var(--text-muted)' }}>
                <div>{d.label}</div>
                {d.sub && <div style={{ opacity: 0.6 }}>{d.sub}</div>}
              </div>
            ))}
          </div>

          {/* Rows */}
          {HOURS.map((hour) => (
            <div
              key={hour}
              className="grid"
              style={{ gridTemplateColumns: `48px repeat(${colCount}, 1fr)`, gap: 2, marginBottom: 2 }}
            >
              <div className="text-xs text-right pr-2 flex items-center justify-end" style={{ color: 'var(--text-muted)' }}>
                {String(hour).padStart(2, '0')}:00
              </div>
              {dates.map((d) => {
                const state = isSelected(d.key, hour);
                return (
                  <div
                    key={d.key}
                    data-day={d.key}
                    data-hour={hour}
                    onMouseDown={readOnly ? undefined : () => startDrag(d.key, hour)}
                    onMouseEnter={readOnly ? undefined : () => handleMouseEnter(d.key, hour)}
                    onTouchStart={readOnly ? undefined : (e) => handleTouchStart(e, d.key, hour)}
                    className={readOnly ? 'h-7 rounded' : 'h-7 rounded cursor-pointer transition-all duration-100 hover:opacity-80'}
                    style={{
                      background: state === 'available'
                        ? 'rgba(34,211,160,0.35)'
                        : state === 'prefer_not'
                        ? 'rgba(245,158,11,0.35)'
                        : 'var(--surface)',
                      border: state
                        ? `1px solid ${state === 'available' ? 'rgba(34,211,160,0.6)' : 'rgba(245,158,11,0.6)'}`
                        : '1px solid var(--border)',
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {value.length > 0 && !readOnly && (
        <div className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
          {t('grid.count', {
            n: value.length,
            a: value.filter((s) => s.preference === 'available').length,
            p: value.filter((s) => s.preference === 'prefer_not').length,
          })}
        </div>
      )}
      {readOnly && (
        <div className="mt-3 flex gap-4 text-xs" style={{ color: 'var(--text-muted)' }}>
          <span>🟩 {t('grid.legend.solid')}</span>
          <span>🟨 {t('grid.legend.hollow')}</span>
        </div>
      )}
    </div>
  );
}
