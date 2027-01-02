import type { WorkoutRead } from '../workouts/workout-reads';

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
export type WorkoutSetRow = { id: string; workoutId: string; exerciseId: string; name: string | null; position: number; completedAt: Date | null; occurrenceId?: string };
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
      const key = row.occurrenceId ?? row.exerciseId;
      const group = grouped.get(key) ?? [];
      group.push(row);
      grouped.set(key, group);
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

/** Adapt one effective scoped snapshot without turning targets into actuals. */
export function effectiveTodayRows(read:WorkoutRead) {
  const asDate=(value:string|null):Date|null=>{if(!value)return null;const date=new Date(value.replace(' ','T').replace(/(\.\d{3})\d+/,'$1'));return Number.isFinite(date.getTime())?date:null;};
  const plans:PlanRow[]=read.templates.map(template=>({id:template.id,name:template.name,weekdays:template.weekdays}));
  const details:PlanExerciseRow[]=read.templates.flatMap(template=>template.items.map(item=>({id:item.id,planId:template.id,position:item.position,name:item.name,targetSets:item.setCount})));
  const workouts:WorkoutRow[]=[];const sets:WorkoutSetRow[]=[];
  for(const session of read.sessions) {
    const start=asDate(session.startedAt),end=asDate(session.endedAt);
    if(!start || (session.state==='completed' && !end))continue;
    if(!['active','paused','suspended','completed'].includes(session.state))continue;
    workouts.push({id:session.id,name:session.name,planId:session.sourceTemplateId,startedAt:start,endedAt:session.state==='completed'?end:null});
    for(const item of session.items) for(const slot of item.slots) {
      const completed=asDate(slot.completedAt),legacy=slot.legacy;
      if(!completed || legacy?.is_warmup===1 || legacy?.is_warmup===true)continue;
      const actual=(slot.reps!==null && slot.weightKg!==null) || !!legacy && (typeof legacy.duration_seconds==='number' || typeof legacy.distance_m==='number' || slot.reps!==null);
      if(actual)sets.push({id:slot.id,workoutId:session.id,exerciseId:item.exerciseId,occurrenceId:item.id,name:item.name,position:slot.position,completedAt:completed});
    }
  }
  return {plans,details,workouts,sets};
}

/** Avoid showing a template again when its session is already visible. */
export function distinctTodayWorkouts<T extends {id:string}>(plans:readonly T[], scheduled:readonly T[], visibleSourceIds:readonly (string|null|undefined)[]) {
  const shown=new Set(visibleSourceIds.filter((id):id is string=>!!id));
  const scheduledDistinct=scheduled.filter(plan=>!shown.has(plan.id));
  for(const plan of scheduledDistinct) shown.add(plan.id);
  return {scheduled:scheduledDistinct,other:plans.filter(plan=>!shown.has(plan.id))};
}
