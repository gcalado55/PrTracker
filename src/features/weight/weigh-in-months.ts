/**
 * The Weigh-ins screen's grouping: months, newest first, each with its average
 * and how that compares with the month before. Pure functions of newest-first
 * weigh-ins, in the phone's local time.
 */
import type { WeighIn } from './use-weigh-ins';

export type MonthEntry = {
  weighIn: WeighIn;
  /** The weigh-in just before this one (null for the very first). */
  previous: WeighIn | null;
};

export type WeighInMonth = {
  /** "2026-12", unique and stable. */
  key: string;
  year: number;
  /** The month's first day. */
  start: Date;
  /** Newest first. */
  entries: MonthEntry[];
  avgKg: number;
  /** The closest earlier month with a weigh-in, which isn't always the calendar month before. */
  previous: { start: Date; avgKg: number } | null;
};

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function groupByMonth(weighIns: WeighIn[]): WeighInMonth[] {
  const months: WeighInMonth[] = [];
  weighIns.forEach((weighIn, i) => {
    const key = monthKey(weighIn.measuredAt);
    let month = months[months.length - 1];
    if (month?.key !== key) {
      const start = new Date(weighIn.measuredAt.getFullYear(), weighIn.measuredAt.getMonth(), 1);
      month = { key, year: start.getFullYear(), start, entries: [], avgKg: 0, previous: null };
      months.push(month);
    }
    month.entries.push({ weighIn, previous: weighIns[i + 1] ?? null });
  });
  for (const month of months) {
    month.avgKg = month.entries.reduce((sum, e) => sum + e.weighIn.weightKg, 0) / month.entries.length;
  }
  months.forEach((month, i) => {
    const before = months[i + 1];
    if (before) month.previous = { start: before.start, avgKg: before.avgKg };
  });
  return months;
}

/** The years on record, newest first. `months` newest first. */
export function yearsOf(months: readonly { year: number }[]): number[] {
  return [...new Set(months.map((m) => m.year))];
}
