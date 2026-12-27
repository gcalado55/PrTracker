import { addDays, dayKey, type Period, type PeriodKind } from './water-model';

const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, options);
const TIME = fmt({ hour: 'numeric', minute: '2-digit' });
const DAY = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const DAY_YEAR = fmt({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const DAY_SHORT = fmt({ day: 'numeric', month: 'short' });
const DATE_YEAR = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
const MONTH_YEAR = fmt({ month: 'long', year: 'numeric' });

/** The phone writes 13:00 as "1 PM". */
export const TWELVE_HOUR = !TIME.format(new Date(2026, 0, 1, 13)).includes('13');

export function formatTime(date: Date): string {
  return TIME.format(date);
}

/** "Today", "Yesterday", "Thu, 24 Dec", "Wed, 24 Dec 2025". */
export function formatDay(date: Date, now: Date): string {
  const key = dayKey(date);
  if (key === dayKey(now)) return 'Today';
  if (key === dayKey(addDays(now, -1))) return 'Yesterday';
  return (date.getFullYear() === now.getFullYear() ? DAY : DAY_YEAR).format(date);
}

/** "21 Dec – 27 Dec 2026", "December 2026", "2026". */
export function periodLabel(period: Period): string {
  if (period.kind === 'year') return String(period.start.getFullYear());
  if (period.kind === 'month') return MONTH_YEAR.format(period.start);
  const last = addDays(period.end, -1);
  const first = period.start.getFullYear() === last.getFullYear() ? DAY_SHORT : DATE_YEAR;
  return `${first.format(period.start)} – ${DATE_YEAR.format(last)}`;
}

/** What one bar covers: a day, or a month of a year. */
export function barLabel(start: Date, kind: PeriodKind): string {
  return kind === 'year' ? MONTH_YEAR.format(start) : DAY.format(start);
}

const WEEKDAY = fmt({ weekday: 'short' });
const MONTH = fmt({ month: 'narrow' });
/** The short label under a bar, or null for the days of a month that go without. */
export function axisLabel(start: Date, kind: PeriodKind): string | null {
  if (kind === 'week') return WEEKDAY.format(start);
  if (kind === 'year') return MONTH.format(start);
  return start.getDate() % 7 === 1 ? String(start.getDate()) : null;
}
