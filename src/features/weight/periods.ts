import type { WeighIn } from './use-weigh-ins';

/**
 * The weight chart shows one date range (a window) at a time: any range of
 * whole days, at most two years long, ending today at the latest. Its length
 * decides what one point is (the grouping):
 * - up to 62 days: one point per day (the day's average)
 * - up to a year: weekly averages (weeks start on Monday)
 * - longer: monthly averages
 * All in the phone's local time.
 */
export type Grouping = 'day' | 'week' | 'month';

/** The longest range the chart shows. */
export const MAX_RANGE_YEARS = 2;
/** The range shown when Progress opens. */
export const DEFAULT_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Start of the day / week (Monday) / month that contains `date`. */
export function startOf(date: Date, grouping: Grouping): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (grouping === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (grouping === 'month') d.setDate(1);
  return d;
}

/** `date` moved by `n` days / weeks / months (calendar-aware, so DST and month lengths are right). */
export function addPeriods(date: Date, grouping: Grouping | 'year', n: number): Date {
  const d = new Date(date);
  if (grouping === 'day') d.setDate(d.getDate() + n);
  if (grouping === 'week') d.setDate(d.getDate() + 7 * n);
  if (grouping === 'month') d.setMonth(d.getMonth() + n);
  if (grouping === 'year') d.setFullYear(d.getFullYear() + n);
  return d;
}

/** A range of whole days: `start` is the first day's midnight, `end` the midnight after the last day. */
export type Window = { start: Date; end: Date };

/** Midnight at the end of today: no window ends later. */
export function endOfToday(now = new Date()): Date {
  return addPeriods(startOf(now, 'day'), 'day', 1);
}

/** The window from `first` to `last`, both days included. */
export function rangeWindow(first: Date, last: Date): Window {
  return { start: startOf(first, 'day'), end: addPeriods(startOf(last, 'day'), 'day', 1) };
}

/** The last `days` days, today included. */
export function lastDays(days: number, now = new Date()): Window {
  const end = endOfToday(now);
  return { start: addPeriods(end, 'day', -days), end };
}

/** Number of days in the window. */
export function daysIn(window: Window): number {
  return Math.round((window.end.getTime() - window.start.getTime()) / DAY_MS);
}

/** What one point stands for in this window (see the top of this file). */
export function groupingFor(window: Window): Grouping {
  const days = daysIn(window);
  if (days <= 62) return 'day';
  if (days <= 366) return 'week';
  return 'month';
}

/** Whole calendar months (first of a month to first of a month), or null. */
function wholeMonths(window: Window): number | null {
  if (window.start.getDate() !== 1 || window.end.getDate() !== 1) return null;
  const s = window.start;
  const e = window.end;
  return e.getFullYear() * 12 + e.getMonth() - (s.getFullYear() * 12 + s.getMonth());
}

/**
 * The window one length older (-1) or newer (+1): whole months move by
 * months, anything else by its number of days. Never past today: a newer
 * window that would end in the future ends today instead.
 */
export function shiftWindow(window: Window, direction: -1 | 1, now = new Date()): Window {
  const months = wholeMonths(window);
  const unit: Grouping = months ? 'month' : 'day';
  const size = months ?? daysIn(window);
  const shifted = {
    start: addPeriods(window.start, unit, direction * size),
    end: addPeriods(window.end, unit, direction * size),
  };
  const last = endOfToday(now);
  if (shifted.end > last) return { start: addPeriods(last, unit, -size), end: last };
  return shifted;
}

/** True when the window already ends today (so there's nothing newer). */
export function isLatest(window: Window, now = new Date()): boolean {
  return window.end >= endOfToday(now);
}

/** How many days / weeks / months the window covers (part-periods count). */
export function periodsIn(window: Window, grouping: Grouping): number {
  let n = 0;
  for (let d = startOf(window.start, grouping); d < window.end; d = addPeriods(d, grouping, 1)) n++;
  return n;
}

export type Point = {
  /** Start of the day / week / month (can be before the window's start: weeks and months stick out). */
  start: Date;
  /** Average of the weigh-ins in it. */
  avgKg: number;
  minKg: number;
  maxKg: number;
  count: number;
};

/** One point per day / week / month in the window that has weigh-ins, oldest first. */
export function pointsIn(weighIns: WeighIn[], grouping: Grouping, window: Window): Point[] {
  const byStart = new Map<number, number[]>();
  for (const w of weighIns) {
    if (w.measuredAt < window.start || w.measuredAt >= window.end) continue;
    const key = startOf(w.measuredAt, grouping).getTime();
    const list = byStart.get(key);
    if (list) list.push(w.weightKg);
    else byStart.set(key, [w.weightKg]);
  }
  return [...byStart.entries()]
    .sort(([a], [b]) => a - b)
    .map(([start, kgs]) => ({
      start: new Date(start),
      avgKg: kgs.reduce((a, b) => a + b, 0) / kgs.length,
      minKg: Math.min(...kgs),
      maxKg: Math.max(...kgs),
      count: kgs.length,
    }));
}

/** Summary of a window: average of every weigh-in, first-to-last change, lowest and highest. */
export function summarizeWindow(weighIns: WeighIn[], window: Window, points: Point[]) {
  const inWindow = weighIns.filter((w) => w.measuredAt >= window.start && w.measuredAt < window.end);
  if (!inWindow.length) return null;
  const kgs = inWindow.map((w) => w.weightKg);
  return {
    averageKg: kgs.reduce((a, b) => a + b, 0) / kgs.length,
    /** Last point minus first point (null with a single point). */
    changeKg: points.length > 1 ? points[points.length - 1].avgKg - points[0].avgKg : null,
    /**
     * The change spread over the weeks between the first and last point: how fast weight is
     * going up or down. Null until the points are at least a week apart.
     */
    perWeekKg: perWeek(points),
    lowestKg: Math.min(...kgs),
    highestKg: Math.max(...kgs),
    count: kgs.length,
  };
}

function perWeek(points: Point[]): number | null {
  if (points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const weeks = (last.start.getTime() - first.start.getTime()) / (7 * DAY_MS);
  return weeks >= 1 ? (last.avgKg - first.avgKg) / weeks : null;
}

/** True when there are weigh-ins before the window (so "older" can page back). */
export function hasOlder(weighIns: WeighIn[], window: Window): boolean {
  return weighIns.some((w) => w.measuredAt < window.start);
}

const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, options);
const DAY = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const DAY_SHORT = fmt({ day: 'numeric', month: 'short' });
const DAY_YEAR = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
const MONTH = fmt({ month: 'short' });
const MONTH_YEAR = fmt({ month: 'long', year: 'numeric' });

/** What one point stands for: "Mon, 1 Dec", "Week of 1 Dec", "December 2026". */
export function pointLabel(start: Date, grouping: Grouping): string {
  if (grouping === 'day') return DAY.format(start);
  if (grouping === 'week') return `Week of ${DAY_SHORT.format(start)}`;
  return MONTH_YEAR.format(start);
}

/** Short axis label under the chart: "1 Dec", "Jul". */
export function axisLabel(date: Date, grouping: Grouping): string {
  if (grouping === 'month') return MONTH.format(date);
  return DAY_SHORT.format(date);
}

/**
 * Where a day / week / month sits on the chart: the middle of the part inside
 * the window, in milliseconds, so gaps in the data show as gaps.
 */
export function middleOf(start: Date, grouping: Grouping, window: Window): number {
  const from = Math.max(start.getTime(), window.start.getTime());
  const to = Math.min(addPeriods(start, grouping, 1).getTime(), window.end.getTime());
  return (from + to) / 2;
}

/**
 * Date labels under the chart: every Nth day / week / month, at most `max`,
 * counted back from the newest so it's always labelled.
 */
export function axisMarks(window: Window, grouping: Grouping, max = 5, label = axisLabel): { at: number; label: string }[] {
  const every = Math.max(1, Math.ceil(periodsIn(window, grouping) / max));
  const marks: { at: number; label: string }[] = [];
  for (
    let d = startOf(addPeriods(window.end, 'day', -1), grouping);
    d >= startOf(window.start, grouping);
    d = addPeriods(d, grouping, -every)
  ) marks.push({ at: middleOf(d, grouping, window), label: label(d, grouping) });
  return marks;
}

/** The window as text: "21 Nov – 20 Dec 2026", "21 Nov 2025 – 20 Dec 2026", "20 Dec 2026". */
export function windowLabel(window: Window): string {
  const last = addPeriods(window.end, 'day', -1);
  if (last.getTime() === window.start.getTime()) return DAY_YEAR.format(last);
  if (last.getFullYear() === window.start.getFullYear()) return `${DAY_SHORT.format(window.start)} – ${DAY_YEAR.format(last)}`;
  return `${DAY_YEAR.format(window.start)} – ${DAY_YEAR.format(last)}`;
}

/** Month and year, for the date picker's header: "December 2026". */
export function monthLabel(date: Date): string {
  return MONTH_YEAR.format(date);
}
