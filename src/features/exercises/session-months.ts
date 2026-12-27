/**
 * An exercise's History by month, newest first: each month with its best
 * result and how that compares with the month before. Pure, in the phone's
 * local time. Weigh-ins does the same with averages (weigh-in-months.ts).
 */
import { type Measure, progressPoints, type Session } from './exercise-model';

export type SessionEntry = {
  session: Session;
  /** The session's best working set; null when it only has warm-ups. */
  value: number | null;
  /** The same for the closest earlier session that has one. */
  previous: number | null;
};

export type SessionMonth = {
  /** "2026-12", unique and stable. */
  key: string;
  year: number;
  /** The month's first day. */
  start: Date;
  /** Newest first. */
  entries: SessionEntry[];
  best: number | null;
  /** The closest earlier month with a best, which isn't always the calendar month before. */
  previous: { start: Date; best: number } | null;
};

/** `sessions` newest first, as `toSessions` gives them. */
export function sessionsByMonth(sessions: readonly Session[], measure: Measure): SessionMonth[] {
  const values = new Map(progressPoints(sessions, measure).map((point) => [point.key, point.value]));
  const months: SessionMonth[] = [];
  /** The last entry with a value, waiting for the one before it. */
  let later: SessionEntry | null = null;
  for (const session of sessions) {
    const start = new Date(session.date.getFullYear(), session.date.getMonth(), 1);
    const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
    if (months[months.length - 1]?.key !== key) {
      months.push({ key, year: start.getFullYear(), start, entries: [], best: null, previous: null });
    }
    const month = months[months.length - 1];
    const entry: SessionEntry = { session, value: values.get(session.key) ?? null, previous: null };
    if (entry.value !== null) {
      if (later) later.previous = entry.value;
      later = entry;
      month.best = Math.max(month.best ?? entry.value, entry.value);
    }
    month.entries.push(entry);
  }
  months.forEach((month, i) => {
    const before = months.slice(i + 1).find((m) => m.best !== null);
    if (before) month.previous = { start: before.start, best: before.best! };
  });
  return months;
}
