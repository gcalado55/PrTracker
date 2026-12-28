/**
 * Everything the water screens calculate, without React or the database, so
 * Node can test it (scripts/test-water.mts). Amounts are ml. Days are local
 * calendar days, moved with calendar arithmetic so daylight saving is right.
 */
export type WaterEntry = { id: string; at: Date; ml: number };

/** One change of the goal. `ml` null = the goal was removed. */
export type GoalChange = { id: string; effectiveOn: string; ml: number | null; setAt: Date };

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** "2026-12-26" in local time. Sorts as text. */
export function dayKey(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The goal that counts on a day: the latest change made for that day or an earlier one. */
export function goalOn(goals: readonly GoalChange[], day: string): number | null {
  let best: GoalChange | null = null;
  for (const goal of goals) {
    if (goal.effectiveOn > day) continue;
    if (!best || compareChanges(goal, best) > 0) best = goal;
  }
  return best?.ml ?? null;
}

function compareChanges(a: GoalChange, b: GoalChange): number {
  if (a.effectiveOn !== b.effectiveOn) return a.effectiveOn < b.effectiveOn ? -1 : 1;
  return a.setAt.getTime() - b.setAt.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** Ounces are stored as rounded ml, so allow a hair under the goal. */
const TOLERANCE_ML = 0.01;
export function goalReached(totalMl: number, goalMl: number): boolean {
  return totalMl >= goalMl - TOLERANCE_ML;
}

/** Whole percent of the goal, rounded down, so 100 always means reached. Can pass 100. */
export function goalPercent(totalMl: number, goalMl: number): number {
  const percent = Math.floor((totalMl / goalMl) * 100);
  return goalReached(totalMl, goalMl) ? Math.max(100, percent) : percent;
}

/** How full the glass is, 0 to 1; null without a goal. */
export function fillOf(totalMl: number, goalMl: number | null): number | null {
  if (goalMl === null) return null;
  return goalReached(totalMl, goalMl) ? 1 : Math.max(0, totalMl / goalMl);
}

export function sumMl(entries: readonly WaterEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.ml, 0);
}

/** The day's entries, newest first. */
export function entriesOn(entries: readonly WaterEntry[], day: Date): WaterEntry[] {
  const key = dayKey(day);
  return entries
    .filter((entry) => dayKey(entry.at) === key)
    .sort((a, b) => b.at.getTime() - a.at.getTime() || a.id.localeCompare(b.id));
}

/** Total per day, only for days with at least one entry. */
export function totalsByDay(entries: readonly WaterEntry[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const entry of entries) {
    const key = dayKey(entry.at);
    totals.set(key, (totals.get(key) ?? 0) + entry.ml);
  }
  return totals;
}

export type DrinkDay = { key: string; date: Date; entries: WaterEntry[]; totalMl: number; reached: boolean };

/** The days with drinks, newest first, each with its drinks (newest first) and whether that day's goal was reached. */
export function drinkDays(entries: readonly WaterEntry[], goals: readonly GoalChange[]): DrinkDay[] {
  return [...totalsByDay(entries)]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, totalMl]) => {
      const date = parseDayKey(key)!;
      const goal = goalOn(goals, key);
      return { key, date, entries: entriesOn(entries, date), totalMl, reached: goal !== null && goalReached(totalMl, goal) };
    });
}

/** Local midnight of a "2026-12-26" key, or null when it isn't a real day. */
export function parseDayKey(key: string | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key ?? '');
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dayKey(date) === key ? date : null;
}

/** A clock time on a day, or null when it's not a real time. */
export function timeOn(day: Date, hours: number, minutes: number): Date | null {
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);
}

/**
 * The moment for an edited entry. An untouched day and time keep the exact one: the
 * form has no seconds, and when clocks go back the same time happens twice.
 */
export function editedTime(saved: Date | null, day: Date, hours: number, minutes: number): Date | null {
  const same = saved && dayKey(saved) === dayKey(day) && saved.getHours() === hours && saved.getMinutes() === minutes;
  return same ? saved : timeOn(day, hours, minutes);
}

// --- Trend -----------------------------------------------------------------

export type PeriodKind = 'week' | 'month' | 'year';
/** Whole days: `start` is the first day's midnight, `end` the midnight after the last. */
export type Period = { kind: PeriodKind; start: Date; end: Date };

export function periodOf(kind: PeriodKind, date: Date): Period {
  const y = date.getFullYear();
  const m = date.getMonth();
  if (kind === 'week') {
    const start = addDays(date, -((date.getDay() + 6) % 7));
    return { kind, start, end: addDays(start, 7) };
  }
  if (kind === 'month') return { kind, start: new Date(y, m, 1), end: new Date(y, m + 1, 1) };
  return { kind, start: new Date(y, 0, 1), end: new Date(y + 1, 0, 1) };
}

export function shiftPeriod(period: Period, by: -1 | 1): Period {
  return periodOf(period.kind, by === 1 ? period.end : addDays(period.start, -1));
}

export function hasNewer(period: Period, now: Date): boolean {
  return period.end <= now;
}

export function hasOlder(period: Period, firstEntry: Date | null): boolean {
  return firstEntry !== null && firstEntry < period.start;
}

export type Bar = {
  start: Date;
  /** The day's total, or the month's average per logged day; null when there's nothing to show. */
  ml: number | null;
  goalMl: number | null;
  reached: boolean;
  /** Starts after today. */
  future: boolean;
  /** This month, with drinks from today only: there's no average until today is over. */
  todayOnly: boolean;
  /** Today, while more drinks can still change its result. Never a month. */
  unfinished: boolean;
};

/** One bar per day of a week or month, or per month of a year. */
export function barsIn(period: Period, totals: ReadonlyMap<string, number>, goals: readonly GoalChange[], now: Date): Bar[] {
  const today = startOfDay(now);
  const bars: Bar[] = [];
  const add = (start: Date, ml: number | null, goalMl: number | null, todayOnly = false) => {
    const reached = ml !== null && goalMl !== null && goalReached(ml, goalMl);
    const unfinished = period.kind !== 'year' && start.getTime() === today.getTime() && !reached;
    bars.push({ start, ml, goalMl, todayOnly, unfinished, reached, future: start > today });
  };
  if (period.kind !== 'year') {
    for (let day = period.start; day < period.end; day = addDays(day, 1)) {
      const key = dayKey(day);
      add(day, totals.get(key) ?? null, day > today ? null : goalOn(goals, key));
    }
    return bars;
  }
  for (let month = 0; month < 12; month++) {
    const start = new Date(period.start.getFullYear(), month, 1);
    const last = new Date(period.start.getFullYear(), month + 1, 0);
    const goalDay = last < today ? last : today;
    const average = averageBetween(start, addDays(last, 1), totals, today);
    const todayOnly = average === null && start <= today && today <= last && totals.has(dayKey(today));
    add(start, average, start > today ? null : goalOn(goals, dayKey(goalDay)), todayOnly);
  }
  return bars;
}

/** Average total of the logged days from `start` up to `end`, without today: it isn't over yet. */
function averageBetween(start: Date, end: Date, totals: ReadonlyMap<string, number>, today: Date): number | null {
  let sum = 0;
  let count = 0;
  for (let day = start; day < end && day < today; day = addDays(day, 1)) {
    const total = totals.get(dayKey(day));
    if (total === undefined) continue;
    sum += total;
    count++;
  }
  return count ? sum / count : null;
}

// --- The week on Log ---------------------------------------------------------

export type WeekMark = {
  date: Date;
  isToday: boolean;
  ml: number | null;
  /** How much of that day's goal was drunk, 0 to 1. */
  share: number;
  /**
   * With drinks, reached: at the goal. partial: some of it. logged: there's no goal.
   * Without, missed: a past day. open: today, still possible. none: before the first drink ever.
   */
  state: 'reached' | 'partial' | 'logged' | 'missed' | 'open' | 'none' | 'future';
};

/** What the week row shows for each day, Monday to Sunday. `first` is the first drink ever logged. Missed and open mean the same as for weigh-ins. */
export function weekMarks(week: Period, totals: ReadonlyMap<string, number>, goals: readonly GoalChange[], first: Date | null, now: Date): WeekMark[] {
  const today = startOfDay(now).getTime();
  const since = first === null ? Infinity : startOfDay(first).getTime();
  return barsIn(week, totals, goals, now).map(({ start, ml, goalMl, future, reached }) => ({
    date: start,
    isToday: start.getTime() === today,
    ml,
    share: ml === null ? 0 : fillOf(ml, goalMl) ?? 0,
    state: future ? 'future'
      : ml !== null ? (goalMl === null ? 'logged' : reached ? 'reached' : 'partial')
      : start.getTime() === today ? 'open'
      : start.getTime() >= since ? 'missed' : 'none',
  }));
}

/** The same weekday one week back or forward, but never after today. */
export function sameDayInWeek(day: Date, by: -1 | 1, now: Date): Date {
  const next = addDays(day, by * 7);
  const today = startOfDay(now);
  return next > today ? today : next;
}

export type PeriodSummary = {
  averageMl: number | null;
  /** Days the goal was reached, out of `goalDaysOf` days that had one. */
  goalDays: number;
  goalDaysOf: number;
};

/** The two numbers under the graph. Goal days count from the first entry ever; today only once its goal is reached. */
export function summarizePeriod(
  period: Period,
  totals: ReadonlyMap<string, number>,
  goals: readonly GoalChange[],
  firstEntry: Date | null,
  now: Date
): PeriodSummary {
  const today = startOfDay(now);
  let goalDays = 0;
  let goalDaysOf = 0;
  if (firstEntry) {
    const first = startOfDay(firstEntry);
    for (let day = first > period.start ? first : period.start; day < period.end && day <= today; day = addDays(day, 1)) {
      const key = dayKey(day);
      const goal = goalOn(goals, key);
      if (goal === null) continue;
      const reached = goalReached(totals.get(key) ?? 0, goal);
      if (day.getTime() === today.getTime() && !reached) continue;
      goalDaysOf++;
      if (reached) goalDays++;
    }
  }
  return { averageMl: averageBetween(period.start, period.end, totals, today), goalDays, goalDaysOf };
}
