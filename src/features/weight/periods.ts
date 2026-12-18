import type { WeighIn } from './use-weigh-ins';

/**
 * Grouping for the weight chart. Each grouping shows a window of points, and
 * the user pages back through older windows:
 * - day: one point per day (the day's average), 30 days per page
 * - week: weekly averages (weeks start on Monday), 26 weeks per page
 * - month: monthly averages, 12 months per page
 * - year: yearly averages, 5 years per page
 * All in the phone's local time.
 */
export type Grouping = 'day' | 'week' | 'month' | 'year';

export const GROUPINGS: { key: Grouping; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

const POINTS_PER_PAGE: Record<Grouping, number> = { day: 30, week: 26, month: 12, year: 5 };

/** Start of the day / week (Monday) / month / year that contains `date`. */
export function startOf(date: Date, grouping: Grouping): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (grouping === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (grouping === 'month') d.setDate(1);
  if (grouping === 'year') d.setMonth(0, 1);
  return d;
}

/** `date` moved by `n` days / weeks / months / years (calendar-aware, so DST and month lengths are right). */
export function addPeriods(date: Date, grouping: Grouping, n: number): Date {
  const d = new Date(date);
  if (grouping === 'day') d.setDate(d.getDate() + n);
  if (grouping === 'week') d.setDate(d.getDate() + 7 * n);
  if (grouping === 'month') d.setMonth(d.getMonth() + n);
  if (grouping === 'year') d.setFullYear(d.getFullYear() + n);
  return d;
}

export type Window = { start: Date; end: Date };

/** The window shown on `page` (0 = the newest, ending with the current day / week / month / year). */
export function windowFor(grouping: Grouping, page: number, now = new Date()): Window {
  const size = POINTS_PER_PAGE[grouping];
  const end = addPeriods(startOf(now, grouping), grouping, 1 - page * size);
  return { start: addPeriods(end, grouping, -size), end };
}

export type Point = {
  /** Start of the day / week / month / year. */
  start: Date;
  /** Average of the weigh-ins in it. */
  avgKg: number;
  minKg: number;
  maxKg: number;
  count: number;
};

/** One point per day / week / month / year in the window that has weigh-ins, oldest first. */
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
    lowestKg: Math.min(...kgs),
    highestKg: Math.max(...kgs),
    count: kgs.length,
  };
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
const MONTH_SHORT_YEAR = fmt({ month: 'short', year: 'numeric' });
const YEAR = fmt({ year: 'numeric' });

/** What one point stands for: "Mon, 1 Dec", "Week of 1 Dec", "December 2026", "2026". */
export function pointLabel(start: Date, grouping: Grouping): string {
  if (grouping === 'day') return DAY.format(start);
  if (grouping === 'week') return `Week of ${DAY_SHORT.format(start)}`;
  if (grouping === 'month') return MONTH_YEAR.format(start);
  return YEAR.format(start);
}

/** Short axis label under the chart: "1 Dec", "Jul", "2026". */
export function axisLabel(date: Date, grouping: Grouping): string {
  if (grouping === 'day' || grouping === 'week') return DAY_SHORT.format(date);
  if (grouping === 'month') return MONTH.format(date);
  return YEAR.format(date);
}

/** The window as text: "17 Nov – 16 Dec 2026", "Jan – Dec 2026", "2022 – 2026". */
export function windowLabel(window: Window, grouping: Grouping): string {
  const last = new Date(window.end.getTime() - 1);
  if (grouping === 'year') return `${YEAR.format(window.start)} – ${YEAR.format(last)}`;
  if (grouping === 'month') return `${MONTH_SHORT_YEAR.format(window.start)} – ${MONTH_SHORT_YEAR.format(last)}`;
  return `${DAY_YEAR.format(window.start)} – ${DAY_YEAR.format(last)}`;
}
