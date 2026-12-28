import type { DayMark } from '@/components/week-tracker';

/** Calendar operations use local civil days, rather than fixed 24-hour intervals. */
export function localDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const result = localDay(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function dayKey(date: Date): string {
  const d = localDay(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function weekDays(date: Date): Date[] {
  const start = addDays(date, -((date.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export type CalendarClock = {
  now: () => Date;
  timeout: (callback: () => void, delay: number) => unknown;
  clearTimeout: (handle: unknown) => void;
  interval: (callback: () => void, delay: number) => unknown;
  clearInterval: (handle: unknown) => void;
  onForeground: (callback: () => void) => () => void;
};

/** Refresh at local midnight, foreground return and periodically for clock/zone changes. */
export function watchCalendarClock(clock: CalendarClock, update: (date: Date) => void): () => void {
  let midnight: unknown;
  let active = true;
  const refresh = () => {
    if (!active) return;
    const current = clock.now();
    update(current);
    if (midnight !== undefined) clock.clearTimeout(midnight);
    const next = new Date(current.getFullYear(), current.getMonth(), current.getDate() + 1);
    midnight = clock.timeout(refresh, Math.max(1, next.getTime() - current.getTime()));
  };
  refresh();
  const periodic = clock.interval(refresh, 60_000);
  const unsubscribe = clock.onForeground(refresh);
  return () => { active = false; if (midnight !== undefined) clock.clearTimeout(midnight); clock.clearInterval(periodic); unsubscribe(); };
}

export type WeekdayPlan = { id: string; name: string; weekdays: number };
export type DatedItem = { id: string; name: string; date: Date };

export function itemsOn<T extends DatedItem>(items: readonly T[], date: Date): T[] {
  const key = dayKey(date);
  return items.filter(item => dayKey(item.date) === key);
}

export function templatesOn<T extends WeekdayPlan>(plans: readonly T[], date: Date): T[] {
  const bit = 1 << ((date.getDay() + 6) % 7);
  return plans.filter(plan => (plan.weekdays & bit) !== 0);
}

export type ExerciseDetail = { id: string; name: string | null; sets: number | null; countKind: 'target' | 'recorded'; doneSets?: number };
/** `createdAt` is null while unknown, e.g. a plan made on this phone that hasn't synced yet. */
export type PlanRow = WeekdayPlan & { createdAt: Date | null };
export type PlanExerciseRow = { id: string; planId: string; position: number; name: string | null; targetSets: number | null };
/** `origin` 'exercise' = sets logged from exercises, collected per day. Anything else is a workout someone did in one go. */
export type WorkoutRow = { id: string; name: string; planId: string | null; startedAt: Date; endedAt: Date | null; origin?: string | null };
export type WorkoutSetRow = { id: string; workoutId: string; exerciseId: string; name: string | null; position: number; completedAt: Date | null };
export type Preview = { id: string; source: 'plan' | 'session'; planId: string | null; name: string; date: Date | null; exercises: ExerciseDetail[]; durationMinutes: number | null; endedAt?: Date | null };

/** Only a workout that hasn't begun can be started. */
export function workoutStatus(workout: Preview, now: Date): 'planned' | 'done' | 'unfinished' {
  if (workout.source === 'plan' || !workout.date || workout.date > now) return 'planned';
  return workout.endedAt ? 'done' : 'unfinished';
}

export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return [hours ? `${hours} h` : '', minutes % 60 || !hours ? `${minutes % 60} min` : ''].filter(Boolean).join(' ');
}

const plural = (count: number) => (count === 1 ? 'set' : 'sets');
/** "3 sets", or "2 of 3 sets" when some were left undone. */
export function setsLabel(total: number, done = total): string {
  return done === total ? `${total} ${plural(total)}` : `${done} of ${total} ${plural(total)}`;
}

/** One line for a workout that has begun: "Done · 52 min · 14 sets". */
export function workoutSummary(workout: Preview, now: Date): string {
  const total = workout.exercises.reduce((sum, item) => sum + (item.sets ?? 0), 0);
  const done = workout.exercises.reduce((sum, item) => sum + (item.doneSets ?? 0), 0);
  return [workoutStatus(workout, now) === 'done' ? 'Done' : 'Not finished',
    workout.durationMinutes === null ? '' : formatMinutes(workout.durationMinutes),
    total ? setsLabel(total, done) : ''].filter(Boolean).join(' · ');
}

export function planPreviews(plans: readonly PlanRow[], details: readonly PlanExerciseRow[]): (Preview & PlanRow)[] {
  return plans.map(plan => ({ ...plan, source: 'plan', planId: plan.id, date: null, durationMinutes: null,
    exercises: details.filter(row => row.planId === plan.id).slice().sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
      .map(row => ({ id: row.id, name: row.name, sets: row.targetSets, countKind: 'target' })) }));
}

/**
 * The screen's clock ticks once a minute, so sets logged since the last tick
 * would look like they're still to come. Logged sets are never in the future:
 * if today's are newer than the clock, use their time.
 */
export function clockFor(now: Date, workouts: readonly WorkoutRow[]): Date {
  return workouts.reduce((latest, { origin, startedAt }) =>
    origin === 'exercise' && startedAt > latest && dayKey(startedAt) === dayKey(now) ? startedAt : latest, now);
}

function minutesBetween(start: Date, end: Date | null): number | null {
  const minutes = end ? Math.round((end.getTime() - start.getTime()) / 60_000) : NaN;
  return minutes >= 0 ? Math.max(1, minutes) : null;
}

export function sessionPreviews(workouts: readonly WorkoutRow[], sets: readonly WorkoutSetRow[]): Preview[] {
  return workouts.map(workout => {
    const grouped = new Map<string, WorkoutSetRow[]>();
    for (const row of sets.filter(row => row.workoutId === workout.id).slice().sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))) {
      const group = grouped.get(row.exerciseId) ?? [];
      group.push(row);
      grouped.set(row.exerciseId, group);
    }
    return { id: workout.id, source: 'session', planId: workout.planId, name: workout.name, date: workout.startedAt, endedAt: workout.endedAt,
      // Time between logged sets isn't how long someone trained.
      durationMinutes: workout.origin === 'exercise' ? null : minutesBetween(workout.startedAt, workout.endedAt),
      exercises: [...grouped.entries()].map(([id, rows]) => ({ id, name: rows[0].name, sets: rows.length, doneSets: rows.filter(row => row.completedAt).length, countKind: 'recorded' })) };
  });
}

export type ActivityDay = { date: Date; completed: number; partial: number; missed: boolean; future: boolean };
/** Group consecutive dates into Monday–Sunday calendar weeks. */
export function activityWeeks(days: readonly ActivityDay[]): (ActivityDay | null)[][] {
  if (!days.length) return [];
  const cells: (ActivityDay | null)[] = [...Array((days[0].date.getDay() + 6) % 7).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));
}

export function activityStatus(day: ActivityDay): 'done' | 'partial' | 'missed' | 'none' {
  return day.completed ? 'done' : day.partial ? 'partial' : day.missed ? 'missed' : 'none';
}

/** Days with any training, finished or not. */
export function daysTrained(days: readonly ActivityDay[]): number {
  return days.filter(day => day.completed || day.partial).length;
}

/** The month to name above each week's column: where one begins, and the first column unless the next one already has a name. */
export function monthStarts(weeks: readonly (readonly (ActivityDay | null)[])[]): (Date | null)[] {
  const starts = weeks.map(week => week.find(day => day?.date.getDate() === 1)?.date ?? null);
  if (weeks.length && !starts[0] && !starts[1]) starts[0] = weeks[0].find(day => day !== null)?.date ?? null;
  return starts;
}

/** One short sentence per week for screen readers: only the days with something to report. */
export function weekSummary(week: readonly (ActivityDay | null)[]): string {
  const days = week.filter((day): day is ActivityDay => day !== null);
  if (!days.length) return '';
  const parts = (['done', 'partial', 'missed'] as const).flatMap(status => {
    const names = days.filter(day => activityStatus(day) === status).map(day => day.date.toLocaleDateString(undefined, { weekday: 'long' }));
    return names.length ? [`${status} ${names.join(', ')}`] : [];
  });
  return `Week of ${days[0].date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}: ${parts.join('; ') || 'no recorded activity'}`;
}

/** A day only counts as missed from the day after its plan was created: a new plan has no past to miss. */
export function activityDays(now: Date, workouts: readonly WorkoutRow[], sets: readonly WorkoutSetRow[], plans: readonly PlanRow[] = []): ActivityDay[] {
  const today = localDay(now);
  const start = addDays(weekDays(today)[0], -77);
  const days = Array.from({ length: 84 }, (_, i) => {
    const date = addDays(start, i);
    return { date, completed: 0, partial: 0, missed: false, future: date > today };
  });
  const lookup = new Map(days.map(day => [dayKey(day.date), day]));
  const recorded = new Set<string>();
  for (const workout of workouts) {
    if (workout.startedAt > now) continue;
    const day = lookup.get(dayKey(workout.startedAt));
    if (!day) continue;
    recorded.add(dayKey(day.date));
    if (workout.endedAt && Number.isFinite(workout.endedAt.getTime())) day.completed++;
    else if (sets.some(row => row.workoutId === workout.id && row.completedAt && Number.isFinite(row.completedAt.getTime()))) day.partial++;
  }
  for (const day of days) {
    day.missed = day.date < today && !recorded.has(dayKey(day.date))
      && templatesOn(plans, day.date).some(plan => plan.createdAt !== null && localDay(plan.createdAt) < day.date);
  }
  return days;
}

export function futureItems<T extends DatedItem>(items: readonly T[], now: Date): T[] {
  return items.map((item, index) => ({ item, index })).filter(({ item }) => item.date > now)
    .sort((a, b) => a.item.date.getTime() - b.item.date.getTime() || a.index - b.index).map(({ item }) => item);
}

/** Weekday plans over the next seven days, leaving out days that already have a dated workout from the same plan. */
export function plannedAhead(plans: readonly (Preview & WeekdayPlan)[], sessions: readonly Preview[], now: Date): (Preview & { date: Date })[] {
  return Array.from({ length: 7 }, (_, i) => addDays(now, i + 1)).flatMap(date => templatesOn(plans, date)
    .filter(plan => !sessions.some(item => item.planId === plan.id && item.date !== null && dayKey(item.date) === dayKey(date)))
    .map(plan => ({ ...plan, id: `${plan.id}:${dayKey(date)}`, date })));
}

/** A day someone tapped. It only holds for the owner and the date it was picked on. */
export type DayPick = { owner: string; pickedOn: string; day: string };
export function selectedDay(pick: DayPick | null, owner: string, now: Date): string {
  const today = dayKey(now);
  return pick && pick.owner === owner && pick.pickedOn === today ? pick.day : today;
}

export type Entry = { kind: 'empty'; planId: null } | { kind: 'plan'; planId: string };

/** How each day of the week strip looks, and what screen readers say about it. */
export function weekMarks(week: readonly Date[], now: Date, activity: readonly ActivityDay[], plans: readonly WeekdayPlan[], sessions: readonly Preview[]): { mark: DayMark; status: string }[] {
  const today = dayKey(now);
  const lookup = new Map(activity.map(day => [dayKey(day.date), day]));
  return week.map(date => {
    const key = dayKey(date);
    const day = lookup.get(key);
    const onDay = sessions.filter(item => item.date !== null && dayKey(item.date) === key);
    if (day?.completed) return { mark: { state: 'done' }, status: 'workout done' };
    if (day?.partial) {
      const exercises = onDay.flatMap(item => item.exercises);
      const total = exercises.reduce((sum, item) => sum + (item.sets ?? 0), 0);
      const done = exercises.reduce((sum, item) => sum + (item.doneSets ?? 0), 0);
      return { mark: { state: 'partial', share: total ? done / total : 0 }, status: 'workout not finished' };
    }
    if (day?.missed) return { mark: { state: 'missed' }, status: 'planned workout missed' };
    if (key < today) return { mark: { state: 'none' }, status: 'no workout' };
    const planned = templatesOn(plans, date).length > 0 || onDay.length > 0;
    // As on Progress and Water, today stays open until something is recorded, planned or not.
    if (key === today) return { mark: { state: 'open' }, status: planned ? 'workout planned' : 'no workout yet' };
    return planned ? { mark: { state: 'planned' }, status: 'workout planned' } : { mark: { state: 'future' }, status: 'nothing planned' };
  });
}
