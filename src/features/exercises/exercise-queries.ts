/**
 * What the exercise screens read from the on-device database. Always filtered
 * by owner: the phone also holds the exercises of linked trainers and clients,
 * and clients' sets.
 */
import { parseTimestamp } from '@/db/time';

import type { Exercise, ExerciseKind, Origin, RecordedSet } from './exercise-model';

/** The shared library plus the user's own, archived included. Parameters: user id. */
export const EXERCISES_SQL = `SELECT id, owner_id, name, body_region, muscle, equipment, kind, archived_at
  FROM exercises WHERE owner_id IS NULL OR owner_id = ? ORDER BY name COLLATE NOCASE, id`;

/**
 * Exercises the user has done, most recently recorded first: a set logged now
 * for an earlier day counts as now. A set planned ahead counts from when it was
 * completed. Parameters: user id.
 */
export const RECENT_SQL = `SELECT exercise_id FROM workout_sets
  WHERE user_id = ? AND completed_at IS NOT NULL
  GROUP BY exercise_id ORDER BY MAX(MAX(completed_at, COALESCE(created_at, completed_at))) DESC, exercise_id`;

/**
 * Every completed set of one exercise. Deliberately ignores plans: the history
 * is the same whichever plan, deleted plan or no plan a set came from.
 * Parameters: user id, exercise id.
 */
export const HISTORY_SQL = `SELECT ws.id, ws.workout_id, ws.position, ws.reps, ws.weight_kg, ws.duration_seconds,
    ws.distance_m, ws.is_warmup, ws.completed_at, w.name AS workout_name, w.origin, w.started_at
  FROM workout_sets ws JOIN workouts w ON w.id = ws.workout_id AND w.user_id = ws.user_id
  WHERE ws.user_id = ? AND ws.exercise_id = ? AND ws.completed_at IS NOT NULL`;

export type ExerciseRow = {
  id: string;
  owner_id: string | null;
  name: string;
  body_region: string;
  muscle: string | null;
  equipment: string;
  kind: ExerciseKind;
  archived_at: string | null;
};

export function toExercise(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    isOwn: row.owner_id !== null,
    name: row.name,
    region: row.body_region,
    muscle: row.muscle,
    equipment: row.equipment,
    kind: row.kind,
    isArchived: row.archived_at !== null,
  };
}

export type HistoryRow = {
  id: string;
  workout_id: string;
  position: number;
  reps: number | null;
  weight_kg: number | null;
  duration_seconds: number | null;
  distance_m: number | null;
  is_warmup: number;
  completed_at: string;
  workout_name: string;
  origin: Origin;
  started_at: string;
};

export function toRecordedSet(row: HistoryRow): RecordedSet {
  return {
    id: row.id,
    workoutId: row.workout_id,
    workoutName: row.workout_name,
    origin: row.origin,
    startedAt: parseTimestamp(row.started_at),
    completedAt: parseTimestamp(row.completed_at),
    position: row.position,
    reps: row.reps,
    weightKg: row.weight_kg,
    durationSeconds: row.duration_seconds,
    distanceM: row.distance_m,
    isWarmup: row.is_warmup === 1,
  };
}
