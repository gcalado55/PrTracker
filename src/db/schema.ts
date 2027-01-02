import { DrizzleAppSchema } from '@powersync/drizzle-driver';
import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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
  ...timestamps,
});

export const exercises = sqliteTable('exercises', {
  id: id(),
  /** null = the shared library. */
  owner_id: text('owner_id'),
  name: text('name').notNull(),
  body_region: text('body_region'),
  muscle: text('muscle'),
  equipment: text('equipment'),
  kind: text('kind', { enum: ['weight_reps', 'bodyweight', 'time', 'distance'] }),
  archived_at: text('archived_at'),
  edited_at: text('edited_at'),
  edit_id: text('edit_id'),
  ...timestamps,
});

/** Durable owner-scoped snapshots, never uploaded by the generic uploader. */
export const exerciseChanges = sqliteTable('exercise_changes', {
  id: id(),
  exercise_id: text('exercise_id').notNull(),
  owner_id: text('owner_id').notNull(),
  name: text('name').notNull(),
  body_region: text('body_region'),
  muscle: text('muscle'),
  equipment: text('equipment'),
  kind: text('kind'),
  archived_at: text('archived_at'),
  edited_at: text('edited_at').notNull(),
  edit_id: text('edit_id').notNull(),
  status: text('status', { enum: ['pending', 'failed', 'acknowledged'] }).notNull(),
  failure: text('failure', { enum: ['network', 'rejected'] }),
});

/** Device-wide definitions; these tables never enter the upload queue. */
export const personalExercises = sqliteTable('personal_exercises', {
  id: id(), name: text('name').notNull(), body_region: text('body_region'),
  muscle: text('muscle'), equipment: text('equipment'), kind: text('kind'),
  archived_at: text('archived_at'),
});

/** Private preservation records are not a source for library queries. */
export const exerciseRecovery = sqliteTable('exercise_recovery', {
  id: id(), owner_id: text('owner_id'), source: text('source').notNull(),
  database_owner: text('database_owner'), source_id: text('source_id').notNull(), payload: text('payload').notNull(),
});
export const exerciseMigration = sqliteTable('exercise_migration', {
  id: id(), owner_id: text('owner_id').notNull(), legacy_id: text('legacy_id').notNull(),
  version: integer('version').notNull(),
});
export const personalExerciseSets = sqliteTable('personal_exercise_sets', {
  id: id(), owner_id: text('owner_id').notNull(), workout_id: text('workout_id').notNull(),
  exercise_id: text('exercise_id').notNull(), payload: text('payload').notNull(),
});
export const personalExerciseWorkouts = sqliteTable('personal_exercise_workouts', {
  id: id(), owner_id: text('owner_id').notNull(), payload: text('payload').notNull(),
});
export const personalSetOverrides = sqliteTable('personal_set_overrides', {
  id: id(), owner_id: text('owner_id').notNull(), set_id: text('set_id').notNull(),
  deleted: integer('deleted').notNull(), payload: text('payload'),
});
export const exerciseKindLocks = sqliteTable('exercise_kind_locks', {
  id: id(), kind: text('kind'), unresolved: integer('unresolved').notNull(),
});
/** Prevent a deleted account's cached replica from being preserved again. */
export const exerciseDeletedOwners = sqliteTable('exercise_deleted_owners', { id: id() });
/** Verified provenance only; missing rows are never assumed to be shared. */
export const workoutSyncProvenance = sqliteTable('workout_sync_provenance', {
  id: id(), owner_id: text('owner_id').notNull(), classification: text('classification').notNull(),
});

/** Read-only mirror of the separately verified owner-only projection stream. */
export const workoutProjectionFixture = sqliteTable('workout_projection_fixture', {
  id:id(), owner_id:text('owner_id').notNull(), kind:text('kind').notNull(),
  revision:integer('revision').notNull(), payload:text('payload').notNull(), withdrawn:integer('withdrawn').notNull(),
});
export const workoutLegacyAttestationFixture = sqliteTable('workout_legacy_attestation_fixture', {
  id:id(), parent_id:text('parent_id').notNull(), owner_id:text('owner_id').notNull(), kind:text('kind').notNull(),
  child_ids:text('child_ids').notNull(), revision:integer('revision').notNull(), visible:integer('visible').notNull(),
});

/** Editable workout graphs are device-local and keyed by explicit scope. */
export const localWorkoutTemplates = sqliteTable('local_workout_templates', {
  id: id(), scope: text('scope').notNull(), stable_id: text('stable_id').notNull(), name: text('name').notNull(), weekdays: integer('weekdays').notNull(),
  revision: integer('revision').notNull(), created_at: text('created_at').notNull(), updated_at: text('updated_at').notNull(),
  legacy_payload: text('legacy_payload'), deleted_at: text('deleted_at'),
}, t => [index('local_templates_scope').on(t.scope, t.updated_at)]);
export const localWorkoutTemplateItems = sqliteTable('local_workout_template_items', {
  id: id(), scope: text('scope').notNull(), stable_id: text('stable_id').notNull(), template_id: text('template_id').notNull(), position: integer('position').notNull(),
  exercise_id: text('exercise_id').notNull(), origin: text('origin').notNull(), name: text('name').notNull(), kind: text('kind').notNull(),
  set_count: integer('set_count'), min_reps: integer('min_reps'), max_reps: integer('max_reps'), target_kg: real('target_kg'), legacy_payload: text('legacy_payload'),
}, t => [index('local_template_items_parent').on(t.scope, t.template_id, t.position)]);
export const localWorkoutSessions = sqliteTable('local_workout_sessions', {
  id: id(), scope: text('scope').notNull(), stable_id: text('stable_id').notNull(), source_template_id: text('source_template_id'), source_revision: integer('source_revision'),
  name: text('name').notNull(), state: text('state').notNull(), suspended_state: text('suspended_state'), revision: integer('revision').notNull(),
  started_at: text('started_at').notNull(), ended_at: text('ended_at'), legacy_payload: text('legacy_payload'), deleted_at: text('deleted_at'),
}, t => [index('local_sessions_scope').on(t.scope, t.started_at)]);
export const localWorkoutSessionItems = sqliteTable('local_workout_session_items', {
  id: id(), scope: text('scope').notNull(), stable_id: text('stable_id').notNull(), session_id: text('session_id').notNull(), source_item_id: text('source_item_id'), position: integer('position').notNull(),
  exercise_id: text('exercise_id').notNull(), origin: text('origin').notNull(), name: text('name').notNull(), kind: text('kind').notNull(),
  set_count: integer('set_count').notNull(), min_reps: integer('min_reps'), max_reps: integer('max_reps'), target_kg: real('target_kg'), legacy_payload: text('legacy_payload'),
}, t => [index('local_session_items_parent').on(t.scope, t.session_id, t.position)]);
export const localWorkoutSlots = sqliteTable('local_workout_slots', {
  id: id(), scope: text('scope').notNull(), stable_id: text('stable_id').notNull(), item_id: text('item_id').notNull(), position: integer('position').notNull(),
  reps: integer('reps'), weight_kg: real('weight_kg'), completed_at: text('completed_at'), operation_id: text('operation_id'), legacy_payload: text('legacy_payload'),
}, t => [index('local_slots_parent').on(t.scope, t.item_id, t.position)]);
export const localWorkoutControl = sqliteTable('local_workout_control', {
  id: id(), scope: text('scope').notNull(), kind: text('kind').notNull(), payload: text('payload').notNull(), revision: integer('revision').notNull(),
}, t => [index('local_control_scope').on(t.scope, t.kind)]);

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
  exerciseChanges,
  personalExercises, exerciseRecovery, exerciseMigration, personalExerciseSets,
  personalExerciseWorkouts, personalSetOverrides, exerciseKindLocks, exerciseDeletedOwners, workoutSyncProvenance,
  workoutProjectionFixture, workoutLegacyAttestationFixture,
  localWorkoutTemplates, localWorkoutTemplateItems, localWorkoutSessions, localWorkoutSessionItems, localWorkoutSlots, localWorkoutControl,
  plans,
  planExercises,
  workouts,
  workoutSets,
  bodyWeights,
  trainerClients,
  planAssignments,
};

/** The PowerSync schema, built from the Drizzle tables above. */
export const AppSchema = new DrizzleAppSchema({
  ...drizzleSchema,
  localWorkoutTemplates: { tableDefinition: localWorkoutTemplates, options: { localOnly: true } },
  localWorkoutTemplateItems: { tableDefinition: localWorkoutTemplateItems, options: { localOnly: true } },
  localWorkoutSessions: { tableDefinition: localWorkoutSessions, options: { localOnly: true } },
  localWorkoutSessionItems: { tableDefinition: localWorkoutSessionItems, options: { localOnly: true } },
  localWorkoutSlots: { tableDefinition: localWorkoutSlots, options: { localOnly: true } },
  localWorkoutControl: { tableDefinition: localWorkoutControl, options: { localOnly: true } },
  exerciseChanges: { tableDefinition: exerciseChanges, options: { localOnly: true } },
  personalExercises: { tableDefinition: personalExercises, options: { localOnly: true } },
  exerciseRecovery: { tableDefinition: exerciseRecovery, options: { localOnly: true } },
  exerciseMigration: { tableDefinition: exerciseMigration, options: { localOnly: true } },
  personalExerciseSets: { tableDefinition: personalExerciseSets, options: { localOnly: true } },
  personalExerciseWorkouts: { tableDefinition: personalExerciseWorkouts, options: { localOnly: true } },
  personalSetOverrides: { tableDefinition: personalSetOverrides, options: { localOnly: true } },
  exerciseKindLocks: { tableDefinition: exerciseKindLocks, options: { localOnly: true } },
  exerciseDeletedOwners: { tableDefinition: exerciseDeletedOwners, options: { localOnly: true } },
  workoutSyncProvenance: { tableDefinition: workoutSyncProvenance, options: { localOnly: true } },
});
