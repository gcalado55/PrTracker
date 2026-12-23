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

export type ExerciseDetail = { id: string; name: string | null; sets: number | null; countKind: 'target' | 'recorded' };
export type PlanRow = WeekdayPlan;
export type PlanExerciseRow = { id: string; planId: string; position: number; name: string | null; targetSets: number | null };
export type WorkoutRow = { id: string; name: string; planId: string | null; startedAt: Date; endedAt: Date | null };
export type WorkoutSetRow = { id: string; workoutId: string; exerciseId: string; name: string | null; position: number; completedAt: Date | null };
export type Preview = { id: string; source: 'plan' | 'session'; planId: string | null; name: string; date: Date | null; exercises: ExerciseDetail[]; durationMinutes: number | null };

export function planPreviews(plans: readonly PlanRow[], details: readonly PlanExerciseRow[]): (Preview & WeekdayPlan)[] {
  return plans.map(plan => ({ ...plan, source: 'plan', planId: plan.id, date: null, durationMinutes: null,
    exercises: details.filter(row => row.planId === plan.id).slice().sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
      .map(row => ({ id: row.id, name: row.name, sets: row.targetSets, countKind: 'target' })) }));
}

export function sessionPreviews(workouts: readonly WorkoutRow[], sets: readonly WorkoutSetRow[]): Preview[] {
  return workouts.map(workout => {
    const grouped = new Map<string, WorkoutSetRow[]>();
    for (const row of sets.filter(row => row.workoutId === workout.id).slice().sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))) {
      const group = grouped.get(row.exerciseId) ?? [];
      group.push(row);
      grouped.set(row.exerciseId, group);
    }
    return { id: workout.id, source: 'session', planId: workout.planId, name: workout.name, date: workout.startedAt, durationMinutes: null,
      exercises: [...grouped.entries()].map(([id, rows]) => ({ id, name: rows[0].name, sets: rows.length, countKind: 'recorded' })) };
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

export function activityDays(now: Date, workouts: readonly WorkoutRow[], sets: readonly WorkoutSetRow[], plans: readonly WeekdayPlan[] = []): ActivityDay[] {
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
    day.missed = day.date < today && !recorded.has(dayKey(day.date)) && templatesOn(plans, day.date).length > 0;
  }
  return days;
}

export function futureItems<T extends DatedItem>(items: readonly T[], now: Date): T[] {
  return items.map((item, index) => ({ item, index })).filter(({ item }) => item.date > now)
    .sort((a, b) => a.item.date.getTime() - b.item.date.getTime() || a.index - b.index).map(({ item }) => item);
}

export type Entry = { kind: 'empty'; planId: null } | { kind: 'plan'; planId: string };
