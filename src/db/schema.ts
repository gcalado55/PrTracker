import { DrizzleAppSchema } from '@powersync/drizzle-driver';
import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * The on-device copy of the Supabase tables (supabase/migrations), for PowerSync.
 *
 * - PowerSync stores rows as JSON and exposes each table as a SQLite view, so
 *   there are no local migrations: change this file when a migration adds or
 *   renames a column, and add the table to powersync/sync-config.yaml.
 * - Only text / integer / real exist locally. Timestamps are ISO text
 *   ("2026-12-06 18:30:00.000Z"), booleans are 0/1 (mapped to boolean below).
 * - Every table has a text `id` primary key. New rows get a UUID made on the
 *   phone (`newId()` in ./ids), so they can be created offline.
 * - Postgres defaults (now(), 'kg', ...) only apply once a row reaches the
 *   server, so set every column you read back when inserting.
 */

const id = () => text('id').primaryKey().notNull();
const timestamps = {
  created_at: text('created_at'),
  updated_at: text('updated_at'),
};

export const profiles = sqliteTable('profiles', {
  id: id(),
  display_name: text('display_name'),
  unit_pref: text('unit_pref', { enum: ['kg', 'lb'] }).notNull(),
  is_trainer: integer('is_trainer', { mode: 'boolean' }).notNull(),
  /** Body weight goal; both null = no goal. goal_start_kg is the weight when it was set. */
  goal_weight_kg: real('goal_weight_kg'),
  goal_start_kg: real('goal_start_kg'),
  /** Water amounts on screen; null = follow unit_pref (kg: ml, lb: fl oz). */
  volume_unit: text('volume_unit', { enum: ['ml', 'fl_oz'] }),
  ...timestamps,
});

export const exercises = sqliteTable('exercises', {
  id: id(),
  /** null = the shared library. */
  owner_id: text('owner_id'),
  name: text('name').notNull(),
  body_region: text('body_region').notNull(),
  muscle: text('muscle'),
  equipment: text('equipment').notNull(),
  kind: text('kind', { enum: ['weight_reps', 'bodyweight', 'time', 'distance'] }).notNull(),
  archived_at: text('archived_at'),
  ...timestamps,
});

export const plans = sqliteTable('plans', {
  id: id(),
  owner_id: text('owner_id').notNull(),
  name: text('name').notNull(),
  notes: text('notes'),
  /** Bit mask, Monday = 1 ... Sunday = 64. */
  weekdays: integer('weekdays').notNull(),
  source_assignment_id: text('source_assignment_id'),
  ...timestamps,
});

export const planExercises = sqliteTable('plan_exercises', {
  id: id(),
  plan_id: text('plan_id').notNull(),
  owner_id: text('owner_id').notNull(),
  exercise_id: text('exercise_id').notNull(),
  position: integer('position').notNull(),
  target_sets: integer('target_sets'),
  target_reps_min: integer('target_reps_min'),
  target_reps_max: integer('target_reps_max'),
  target_weight_kg: real('target_weight_kg'),
  rest_seconds: integer('rest_seconds'),
  notes: text('notes'),
  ...timestamps,
});

export const workouts = sqliteTable('workouts', {
  id: id(),
  user_id: text('user_id').notNull(),
  plan_id: text('plan_id'),
  name: text('name').notNull(),
  started_at: text('started_at').notNull(),
  ended_at: text('ended_at'),
  /** 'exercise' = made by logging sets from an exercise's page. Null on rows synced before the column existed: treat as 'workout'. */
  origin: text('origin', { enum: ['workout', 'exercise'] }),
  notes: text('notes'),
  ...timestamps,
});

export const workoutSets = sqliteTable('workout_sets', {
  id: id(),
  workout_id: text('workout_id').notNull(),
  user_id: text('user_id').notNull(),
  exercise_id: text('exercise_id').notNull(),
  position: integer('position').notNull(),
  reps: integer('reps'),
  weight_kg: real('weight_kg'),
  duration_seconds: integer('duration_seconds'),
  distance_m: real('distance_m'),
  rpe: real('rpe'),
  is_warmup: integer('is_warmup', { mode: 'boolean' }).notNull(),
  completed_at: text('completed_at'),
  ...timestamps,
});

export const bodyWeights = sqliteTable('body_weights', {
  id: id(),
  user_id: text('user_id').notNull(),
  measured_at: text('measured_at').notNull(),
  weight_kg: real('weight_kg').notNull(),
  ...timestamps,
});

/** One drink. Private to its owner, unlike body weight. */
export const waterEntries = sqliteTable('water_entries', {
  id: id(),
  user_id: text('user_id').notNull(),
  drunk_at: text('drunk_at').notNull(),
  amount_ml: real('amount_ml').notNull(),
  ...timestamps,
});

/** One row per change of the daily goal, so past days keep the goal they had. */
export const waterGoals = sqliteTable('water_goals', {
  id: id(),
  user_id: text('user_id').notNull(),
  /** Local calendar date, "2026-12-26": the first day this goal counts for. */
  effective_on: text('effective_on').notNull(),
  /** null = the goal was removed. */
  goal_ml: real('goal_ml'),
  set_at: text('set_at').notNull(),
  ...timestamps,
});

export const trainerClients = sqliteTable('trainer_clients', {
  id: id(),
  trainer_id: text('trainer_id').notNull(),
  client_id: text('client_id'),
  status: text('status', { enum: ['invited', 'active', 'ended'] }).notNull(),
  invite_code: text('invite_code'),
  accepted_at: text('accepted_at'),
  ended_at: text('ended_at'),
  ...timestamps,
});

export const planAssignments = sqliteTable('plan_assignments', {
  id: id(),
  plan_id: text('plan_id').notNull(),
  trainer_id: text('trainer_id').notNull(),
  client_id: text('client_id').notNull(),
  message: text('message'),
  status: text('status', { enum: ['pending', 'accepted', 'declined'] }).notNull(),
  sent_at: text('sent_at').notNull(),
  responded_at: text('responded_at'),
  ...timestamps,
});

export const drizzleSchema = {
  profiles,
  exercises,
  plans,
  planExercises,
  workouts,
  workoutSets,
  bodyWeights,
  waterEntries,
  waterGoals,
  trainerClients,
  planAssignments,
};

/** The PowerSync schema, built from the Drizzle tables above. */
export const AppSchema = new DrizzleAppSchema(drizzleSchema);
