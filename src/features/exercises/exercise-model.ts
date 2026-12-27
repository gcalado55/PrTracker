/**
 * Exercise rules without React or the database: the library, what a set may
 * contain, and how recorded sets become sessions, bests and chart points.
 * Values are canonical (kg, meters, seconds); days are in the phone's local time.
 * Tested by scripts/test-exercises.mts.
 */
import { addDays, dayKey, localDay } from '@/features/today/today-model';
import { DISTANCE_M } from '@/lib/distance';
import { DURATION_S } from '@/lib/duration';
import { LIFT_WEIGHT_KG } from '@/lib/units';

// ---------------------------------------------------------------------------
// The library
// ---------------------------------------------------------------------------

export type ExerciseKind = 'weight_reps' | 'bodyweight' | 'time' | 'distance';

/** Same values and order as the database checks (20261206125000_exercise_muscles.sql). */
export const REGIONS = [
  { id: 'chest', label: 'Chest', muscles: ['upper_chest', 'mid_chest', 'lower_chest'] },
  { id: 'back', label: 'Back', muscles: ['lats', 'upper_back', 'traps', 'lower_back'] },
  { id: 'shoulders', label: 'Shoulders', muscles: ['front_delts', 'side_delts', 'rear_delts'] },
  { id: 'arms', label: 'Arms', muscles: ['biceps', 'triceps', 'forearms'] },
  { id: 'core', label: 'Core', muscles: ['abs', 'obliques'] },
  { id: 'legs', label: 'Legs', muscles: ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors'] },
  { id: 'full_body', label: 'Full body', muscles: [] },
  { id: 'cardio', label: 'Cardio', muscles: [] },
  { id: 'other', label: 'Other', muscles: [] },
] as const;
export type Region = (typeof REGIONS)[number]['id'];

export const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'kettlebell', 'bodyweight', 'band', 'other'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const KINDS: { id: ExerciseKind; label: string }[] = [
  { id: 'weight_reps', label: 'Weight and reps' },
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'time', label: 'Time' },
  { id: 'distance', label: 'Distance' },
];

/** "mid_chest" → "Mid chest". */
export function labelOf(value: string): string {
  const text = value.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type Exercise = {
  id: string;
  /** False for the shared library, which can't be edited or archived. */
  isOwn: boolean;
  name: string;
  region: string;
  muscle: string | null;
  equipment: string;
  kind: ExerciseKind;
  isArchived: boolean;
};

/** "Mid chest · Machine", plus "Yours" for the user's own. */
export function exerciseSummary({ region, muscle, equipment, isOwn }: Exercise): string {
  return [labelOf(muscle ?? region), labelOf(equipment), isOwn ? 'Yours' : ''].filter(Boolean).join(' · ');
}

/** Lowercase, without accents. */
function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export function searchExercises(exercises: readonly Exercise[], query: string, region: string | null = null): Exercise[] {
  const wanted = plain(query);
  return exercises.filter((e) => (!region || e.region === region) && plain(e.name).includes(wanted));
}

/** In the order of REGIONS, names A–Z, without empty groups. */
export function groupByRegion(exercises: readonly Exercise[]): { id: Region; label: string; exercises: Exercise[] }[] {
  return REGIONS.map(({ id, label }) => ({
    id,
    label,
    exercises: exercises.filter((e) => e.region === id).sort((a, b) => a.name.localeCompare(b.name)),
  })).filter((group) => group.exercises.length > 0);
}

const RECENT = 5;
/** `recentIds` has the most recently done exercise first. Archived or unknown ones are left out. */
export function recentExercises(active: readonly Exercise[], recentIds: readonly string[]): Exercise[] {
  const byId = new Map(active.map((e) => [e.id, e]));
  return recentIds.flatMap((id) => byId.get(id) ?? []).slice(0, RECENT);
}

const NAME_MAX = 80;
export function nameError(name: string): string | null {
  const length = [...name.trim()].length;
  if (!length) return 'Enter a name.';
  return length > NAME_MAX ? `Use ${NAME_MAX} characters or fewer.` : null;
}

const SUGGESTIONS = 3;
/** Too little typed to mean anything. */
const SUGGEST_FROM = 3;
const wordsOf = (text: string) => plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * Existing exercises that might be the one being typed, closest first. Every
 * typed word starts a word of the existing name ("chest pre" → Chest Press
 * Machine), or every word of the existing name was typed ("Flat Bench Press"
 * → Bench Press). Pass archived exercises too: reusing one keeps its history.
 */
export function similarExercises(exercises: readonly Exercise[], name: string): Exercise[] {
  const typed = wordsOf(name);
  if (plain(name).length < SUGGEST_FROM || !typed.length) return [];
  return exercises
    .map((exercise) => ({ exercise, words: wordsOf(exercise.name) }))
    .filter(({ words }) =>
      words.length > 0 &&
      (typed.every((t) => words.some((w) => w.startsWith(t))) || words.every((w) => typed.includes(w))))
    .sort((a, b) =>
      Math.abs(a.words.length - typed.length) - Math.abs(b.words.length - typed.length) ||
      a.exercise.name.localeCompare(b.exercise.name))
    .slice(0, SUGGESTIONS)
    .map(({ exercise }) => exercise);
}

// ---------------------------------------------------------------------------
// What a set contains
// ---------------------------------------------------------------------------

export type SetValues = {
  reps: number | null;
  /** For bodyweight exercises, the added weight. For dumbbells, one dumbbell. */
  weightKg: number | null;
  durationSeconds: number | null;
  distanceM: number | null;
  isWarmup: boolean;
};
export type SetField = 'weightKg' | 'reps' | 'distanceM' | 'durationSeconds';

export const EMPTY_SET: SetValues = { reps: null, weightKg: null, durationSeconds: null, distanceM: null, isWarmup: false };

/** The fields of each kind, in the order the form shows them. */
export const FIELDS: Record<ExerciseKind, { field: SetField; required: boolean }[]> = {
  weight_reps: [{ field: 'weightKg', required: true }, { field: 'reps', required: true }],
  bodyweight: [{ field: 'reps', required: true }, { field: 'weightKg', required: false }],
  time: [{ field: 'durationSeconds', required: true }],
  distance: [{ field: 'distanceM', required: true }, { field: 'durationSeconds', required: false }],
};

const MAX: Record<SetField, number> = {
  reps: 1000,
  weightKg: LIFT_WEIGHT_KG.max,
  durationSeconds: DURATION_S.max,
  distanceM: DISTANCE_M.max,
};
const WHOLE: Record<SetField, boolean> = { reps: true, weightKg: false, durationSeconds: true, distanceM: false };

/** Why each field can't be saved: nothing entered, or outside what's allowed. Empty = valid. */
export type SetErrors = Partial<Record<SetField, 'missing' | 'range'>>;

export function setErrors(kind: ExerciseKind, values: SetValues): SetErrors {
  const errors: SetErrors = {};
  for (const { field, required } of FIELDS[kind]) {
    const value = values[field];
    if (value === null) {
      if (required) errors[field] = 'missing';
      continue;
    }
    // Only added weight can be zero.
    const positive = field === 'weightKg' && kind === 'bodyweight' ? value >= 0 : value > 0;
    if (!Number.isFinite(value) || !positive || value > MAX[field] || (WHOLE[field] && !Number.isInteger(value))) {
      errors[field] = 'range';
    }
  }
  return errors;
}

/** The values with every field that doesn't belong to this kind cleared. */
export function onlyFieldsOf(kind: ExerciseKind, values: SetValues): SetValues {
  const result: SetValues = { ...EMPTY_SET, isWarmup: values.isWarmup };
  for (const { field } of FIELDS[kind]) result[field] = values[field];
  return result;
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

/** Null on rows synced before the column existed: those are ordinary workouts. */
export type Origin = 'workout' | 'exercise' | null;

/** The name of the workout that collects a day's sets logged from exercises. */
export const LOGGED_WORKOUT_NAME = 'Logged exercises';

export type RecordedSet = SetValues & {
  id: string;
  workoutId: string;
  workoutName: string;
  origin: Origin;
  startedAt: Date;
  /** Null = planned, not done. */
  completedAt: Date | null;
  position: number;
};
export type Session = { key: string; date: Date; name: string; sets: RecordedSet[] };

const inOrder = (a: RecordedSet, b: RecordedSet) =>
  a.completedAt!.getTime() - b.completedAt!.getTime() || a.position - b.position || a.id.localeCompare(b.id);

/**
 * One exercise's completed sets by session, newest first. Sets logged from
 * exercises on one day are one session, even if two offline phones each made a
 * workout for that day.
 */
export function toSessions(sets: readonly RecordedSet[]): Session[] {
  const sessions = new Map<string, Session>();
  for (const set of sets.filter((s) => s.completedAt !== null).sort(inOrder)) {
    const key = set.origin === 'exercise' ? `day:${dayKey(set.startedAt)}` : set.workoutId;
    const session = sessions.get(key);
    if (!session) sessions.set(key, { key, date: set.startedAt, name: set.workoutName, sets: [set] });
    else {
      session.sets.push(set);
      if (set.startedAt < session.date) session.date = set.startedAt;
    }
  }
  return [...sessions.values()].sort((a, b) => b.date.getTime() - a.date.getTime() || a.key.localeCompare(b.key));
}

/** What the form starts with: the latest working set, or nothing when there is none. */
export function startingValues(kind: ExerciseKind, sets: readonly RecordedSet[]): SetValues {
  const working = sets.filter((s) => s.completedAt !== null && !s.isWarmup).sort(inOrder);
  const latest = working[working.length - 1];
  return latest ? onlyFieldsOf(kind, latest) : EMPTY_SET;
}

export type WorkoutChoice = { id: string; origin: Origin; startedAt: Date; endedAt: Date | null };

/**
 * The workout a new set joins, or null to make one. A set for today joins a
 * workout that is under way; otherwise the day's logged exercises.
 */
export function workoutFor<T extends WorkoutChoice>(workouts: readonly T[], day: Date, now: Date): T | null {
  const key = dayKey(day);
  const onDay = workouts
    .filter((w) => dayKey(w.startedAt) === key)
    .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime() || a.id.localeCompare(b.id));
  const underWay = key === dayKey(now)
    ? onDay.filter((w) => w.origin !== 'exercise' && w.endedAt === null && w.startedAt <= now)
    : [];
  return underWay[underWay.length - 1] ?? onDay.find((w) => w.origin === 'exercise') ?? null;
}

/** When a set logged for `day` was done: now for today, noon for an earlier day (the time isn't known). */
export function timeFor(day: Date, now: Date): Date {
  if (dayKey(day) === dayKey(now)) return now;
  const noon = localDay(day);
  noon.setHours(12);
  return noon;
}

export function isFutureDay(day: Date, now: Date): boolean {
  return localDay(day) > localDay(now);
}

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

export type Measure = 'heaviest' | 'one-rep-max' | 'most-reps' | 'longest-time' | 'longest-distance';

/** What each kind can chart; the first is shown at first. */
export const MEASURES: Record<ExerciseKind, Measure[]> = {
  weight_reps: ['heaviest', 'one-rep-max'],
  bodyweight: ['most-reps'],
  time: ['longest-time'],
  distance: ['longest-distance'],
};

/** Epley's estimate; one rep is the weight itself. */
export function oneRepMax(weightKg: number, reps: number): number {
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

function valueOf(measure: Measure, set: SetValues): number | null {
  switch (measure) {
    case 'heaviest':
      return set.weightKg;
    case 'one-rep-max':
      return set.weightKg !== null && set.reps ? oneRepMax(set.weightKg, set.reps) : null;
    case 'most-reps':
      return set.reps;
    case 'longest-time':
      return set.durationSeconds;
    case 'longest-distance':
      return set.distanceM;
  }
}

export type ProgressPoint = { key: string; date: Date; value: number };

/** One point per session, oldest first. Warm-ups don't count. */
export function progressPoints(sessions: readonly Session[], measure: Measure): ProgressPoint[] {
  return sessions
    .flatMap(({ key, date, sets }) => {
      const values = sets.filter((s) => !s.isWarmup).flatMap((s) => valueOf(measure, s) ?? []);
      return values.length ? [{ key, date, value: Math.max(...values) }] : [];
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** The highest value, on the day it was first reached. */
export function bestOf(points: readonly ProgressPoint[]): ProgressPoint | null {
  return points.reduce<ProgressPoint | null>((best, p) => (!best || p.value > best.value ? p : best), null);
}

/** Last minus first; null with fewer than two sessions. */
export function changeOver(points: readonly ProgressPoint[]): number | null {
  return points.length < 2 ? null : points[points.length - 1].value - points[0].value;
}

export type Range = 'month' | 'year' | 'all';
export const RANGES: { id: Range; label: string }[] = [
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: 'all', label: 'All time' },
];

/** The same date `months` earlier, or that month's last day when it's shorter. */
function monthsBefore(date: Date, months: number): Date {
  const target = new Date(date.getFullYear(), date.getMonth() - months, 1);
  const days = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), days));
  return target;
}

/** Whole days: `start` is the first day's midnight, `end` the midnight after today. */
export function rangeDays(range: Range, now: Date, first: Date | null): { start: Date; end: Date } {
  const today = localDay(now);
  const start = range === 'all' ? localDay(first ?? now) : monthsBefore(today, range === 'year' ? 12 : 1);
  return { start: start > today ? today : start, end: addDays(today, 1) };
}

export function pointsWithin(points: readonly ProgressPoint[], { start, end }: { start: Date; end: Date }): ProgressPoint[] {
  return points.filter((p) => p.date >= start && p.date < end);
}
