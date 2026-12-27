const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const dayThisYear = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const dayOtherYear = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const monthLong = new Intl.DateTimeFormat(undefined, { month: 'long' });
const monthShort = new Intl.DateTimeFormat(undefined, { month: 'short' });
const monthYear = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' });

/** "08:18", in the phone's locale. */
export const formatTime = (date: Date): string => time.format(date);
/** "Wed" */
export const formatWeekday = (date: Date): string => weekday.format(date);
/** "December" */
export const formatMonth = (date: Date): string => monthLong.format(date);
/** "Dec" */
export const formatMonthShort = (date: Date): string => monthShort.format(date);
/** "Dec 2024" */
export const formatMonthYear = (date: Date): string => monthYear.format(date);
/** An earlier month beside the one it's compared with: "Nov", or "Dec 2024" from another year. */
export const formatMonthBefore = (earlier: Date, month: Date): string =>
  earlier.getFullYear() === month.getFullYear() ? formatMonthShort(earlier) : formatMonthYear(earlier);

/** How far back "N days ago" goes; older weigh-ins show their date. */
const DAYS_AGO_LIMIT = 60;

/** Whole calendar days from `date` to `now`, in the phone's time zone (0 = same day). */
function calendarDaysBetween(date: Date, now: Date): number {
  const a = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((b - a) / 86_400_000);
}

/** "Wed, 16 Dec" this year, "16 Dec 2025" other years, in the phone's locale. */
export function formatDate(date: Date, now = new Date()): string {
  return (date.getFullYear() === now.getFullYear() ? dayThisYear : dayOtherYear).format(date);
}

/**
 * How long ago, for the latest weigh-in: "Today, 08:12", "Yesterday, 21:40",
 * "2 days ago" … "60 days ago", then the date ("Mon, 1 Sep", "16 Dec 2025").
 */
export function formatAgo(date: Date, now = new Date()): string {
  const days = calendarDaysBetween(date, now);
  if (days <= 0) return `Today, ${time.format(date)}`;
  if (days === 1) return `Yesterday, ${time.format(date)}`;
  if (days <= DAYS_AGO_LIMIT) return `${days} days ago`;
  return formatDate(date, now);
}
