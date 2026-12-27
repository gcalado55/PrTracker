/**
 * Everything the exercise screens write. Each action is one local transaction,
 * so a failure leaves nothing half-changed; PowerSync uploads it later. The
 * database is passed in, so scripts/test-exercises.mts can run these on SQLite.
 */
import { parseTimestamp, toTimestamp } from '@/db/time';

import {
  type Equipment,
  type ExerciseKind,
  EQUIPMENT,
  isFutureDay,
  LOGGED_WORKOUT_NAME,
  nameError,
  onlyFieldsOf,
  type Origin,
  type Region,
  REGIONS,
  setErrors,
  type SetValues,
  timeFor,
  workoutFor,
} from './exercise-model';

type Params = (string | number | null)[];
type Transaction = {
  execute: (sql: string, params?: Params) => Promise<unknown>;
  getAll: <T>(sql: string, params?: Params) => Promise<T[]>;
  getOptional: <T>(sql: string, params?: Params) => Promise<T | null>;
};
/** The part of the PowerSync database used here. */
export type ActionDatabase = { writeTransaction: <T>(run: (tx: Transaction) => Promise<T>) => Promise<T> };

export type ExerciseInput = {
  name: string;
  region: Region;
  muscle: string | null;
  equipment: Equipment;
  kind: ExerciseKind;
};

/** A refused change, with a message that can be shown. Anything else thrown is an unexpected failure. */
export class ExerciseActionError extends Error {}

export function createExerciseActions({ database, userId, newId, clock = () => new Date() }: {
  database: ActionDatabase;
  userId: string;
  newId: () => string;
  clock?: () => Date;
}) {
  function checkInput({ name, region, muscle, equipment }: ExerciseInput) {
    const problem = nameError(name);
    if (problem) throw new ExerciseActionError(problem);
    const muscles: readonly string[] | undefined = REGIONS.find((r) => r.id === region)?.muscles;
    if (!muscles || (muscle !== null && !muscles.includes(muscle))) throw new ExerciseActionError('Choose a muscle in that body region.');
    if (!EQUIPMENT.includes(equipment)) throw new ExerciseActionError('Choose the equipment.');
  }

  async function ownExercise(tx: Transaction, id: string) {
    const row = await tx.getOptional<{ kind: ExerciseKind }>('SELECT kind FROM exercises WHERE id = ? AND owner_id = ?', [id, userId]);
    if (!row) throw new ExerciseActionError('Only your own exercises can be changed.');
    return row;
  }

  /** The kind of an exercise the user can record: shared or their own. */
  async function kindOf(tx: Transaction, exerciseId: string) {
    const row = await tx.getOptional<{ kind: ExerciseKind }>(
      'SELECT kind FROM exercises WHERE id = ? AND (owner_id IS NULL OR owner_id = ?)', [exerciseId, userId]);
    if (!row) throw new ExerciseActionError('This exercise no longer exists.');
    return row.kind;
  }

  function checkSet(kind: ExerciseKind, values: SetValues): SetValues {
    if (Object.keys(setErrors(kind, values)).length) throw new ExerciseActionError('Check the values of this set.');
    return onlyFieldsOf(kind, values);
  }

  async function ownSet(tx: Transaction, setId: string) {
    const row = await tx.getOptional<{ workout_id: string; exercise_id: string }>(
      'SELECT workout_id, exercise_id FROM workout_sets WHERE id = ? AND user_id = ?', [setId, userId]);
    if (!row) throw new ExerciseActionError('This set no longer exists.');
    return row;
  }

  const setArchived = (id: string, archivedAt: string | null) => database.writeTransaction(async (tx) => {
    await ownExercise(tx, id);
    await tx.execute('UPDATE exercises SET archived_at = ? WHERE id = ? AND owner_id = ?', [archivedAt, id, userId]);
  });

  return {
    /** Adds an exercise of the user's own. Returns its id. */
    createExercise: (input: ExerciseInput) => database.writeTransaction(async (tx) => {
      checkInput(input);
      const id = newId();
      await tx.execute(
        'INSERT INTO exercises (id, owner_id, name, body_region, muscle, equipment, kind) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, userId, input.name.trim(), input.region, input.muscle, input.equipment, input.kind]);
      return id;
    }),

    /** The kind is locked once sets exist: old sets would lose their meaning. */
    updateExercise: (id: string, input: ExerciseInput) => database.writeTransaction(async (tx) => {
      checkInput(input);
      const { kind } = await ownExercise(tx, id);
      if (kind !== input.kind && await tx.getOptional('SELECT id FROM workout_sets WHERE exercise_id = ? AND user_id = ? LIMIT 1', [id, userId])) {
        throw new ExerciseActionError('The type can’t change once sets are recorded.');
      }
      await tx.execute(
        'UPDATE exercises SET name = ?, body_region = ?, muscle = ?, equipment = ?, kind = ? WHERE id = ? AND owner_id = ?',
        [input.name.trim(), input.region, input.muscle, input.equipment, input.kind, id, userId]);
    }),

    archiveExercise: (id: string) => setArchived(id, toTimestamp(clock())),
    restoreExercise: (id: string) => setArchived(id, null),

    /** Records a completed set on `day` (today or earlier). Returns its id. */
    addSet: (exerciseId: string, day: Date, input: SetValues) => database.writeTransaction(async (tx) => {
      const now = clock();
      if (isFutureDay(day, now)) throw new ExerciseActionError('Choose today or an earlier day.');
      const values = checkSet(await kindOf(tx, exerciseId), input);
      const doneAt = timeFor(day, now);

      // Only workouts a set may join. Days are compared after parsing: stored times are UTC text.
      const rows = await tx.getAll<{ id: string; origin: Origin; started_at: string; ended_at: string | null }>(
        `SELECT id, origin, started_at, ended_at FROM workouts
          WHERE user_id = ? AND (origin = 'exercise' OR ended_at IS NULL)`, [userId]);
      const workout = workoutFor(rows.map((row) => ({
        id: row.id,
        origin: row.origin,
        startedAt: parseTimestamp(row.started_at),
        endedAt: row.ended_at ? parseTimestamp(row.ended_at) : null,
      })), day, now);

      const workoutId = workout?.id ?? newId();
      if (!workout) {
        await tx.execute(
          'INSERT INTO workouts (id, user_id, name, started_at, ended_at, origin) VALUES (?, ?, ?, ?, ?, ?)',
          [workoutId, userId, LOGGED_WORKOUT_NAME, toTimestamp(doneAt), toTimestamp(doneAt), 'exercise']);
      } else if (workout.origin === 'exercise' && (!workout.endedAt || workout.endedAt < doneAt)) {
        await tx.execute('UPDATE workouts SET ended_at = ? WHERE id = ? AND user_id = ?', [toTimestamp(doneAt), workoutId, userId]);
      }

      const last = await tx.getOptional<{ position: number | null }>(
        'SELECT MAX(position) AS position FROM workout_sets WHERE workout_id = ? AND user_id = ?', [workoutId, userId]);
      const id = newId();
      await tx.execute(
        `INSERT INTO workout_sets (id, workout_id, user_id, exercise_id, position, reps, weight_kg, duration_seconds, distance_m, is_warmup, completed_at, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, workoutId, userId, exerciseId, (last?.position ?? -1) + 1, values.reps, values.weightKg,
          values.durationSeconds, values.distanceM, values.isWarmup ? 1 : 0, toTimestamp(doneAt),
          // When it was recorded, which can differ from its day. The server's default would be when it synced.
          toTimestamp(now)]);
      return id;
    }),

    /** Changes a set's values and warm-up mark. Its day stays. */
    updateSet: (setId: string, input: SetValues) => database.writeTransaction(async (tx) => {
      const { exercise_id } = await ownSet(tx, setId);
      const values = checkSet(await kindOf(tx, exercise_id), input);
      await tx.execute(
        'UPDATE workout_sets SET reps = ?, weight_kg = ?, duration_seconds = ?, distance_m = ?, is_warmup = ? WHERE id = ? AND user_id = ?',
        [values.reps, values.weightKg, values.durationSeconds, values.distanceM, values.isWarmup ? 1 : 0, setId, userId]);
    }),

    /** Deletes a set, and its workout when that only collected logged exercises and is now empty. */
    deleteSet: (setId: string) => database.writeTransaction(async (tx) => {
      const { workout_id } = await ownSet(tx, setId);
      await tx.execute('DELETE FROM workout_sets WHERE id = ? AND user_id = ?', [setId, userId]);
      if (await tx.getOptional('SELECT id FROM workout_sets WHERE workout_id = ? LIMIT 1', [workout_id])) return;
      await tx.execute("DELETE FROM workouts WHERE id = ? AND user_id = ? AND origin = 'exercise'", [workout_id, userId]);
    }),
  };
}

export type ExerciseActions = ReturnType<typeof createExerciseActions>;
