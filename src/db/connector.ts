import {
  UpdateType,
  type Authenticator,
  type CrudEntry,
  type MutationUploader,
} from '@powersync/common';

import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';
import { getCurrentAuthOwner } from '@/features/auth/auth-provider';
import { exerciseCatalog } from '@/features/exercises/catalog.generated';

type TableName = keyof Database['public']['Tables'];

/** The PowerSync Service URL; unset means the app runs local-only (no sync). */
export const POWERSYNC_URL = process.env.EXPO_PUBLIC_POWERSYNC_URL || null;
/** Explicit opt-in only after the configured endpoint's privacy cutover is verified. */
export const PRIVACY_COMPATIBLE_SYNC = process.env.EXPO_PUBLIC_POWERSYNC_PRIVACY_COMPATIBLE === '1';

/**
 * Download side: PowerSync accepts the user's Supabase access token as-is
 * (it checks the signature against Supabase's public keys).
 */
export function createAuthenticator(): Authenticator {
  let forceRefresh = false;
  return {
    async resolveCredentials() {
      const { data, error } = forceRefresh
        ? await supabase.auth.refreshSession()
        : await supabase.auth.getSession(); // refreshes on its own when expired
      forceRefresh = false;
      if (error) throw error;
      if (!data.session) throw new Error('Not signed in');
      return data.session.access_token;
    },
    invalidateCredentials() {
      forceRefresh = true;
    },
  };
}

/** SQLite has no booleans: these arrive as 0/1 and go to Postgres as true/false. */
const BOOLEAN_COLUMNS: Partial<Record<TableName, string[]>> = {
  profiles: ['is_trainer'],
  workout_sets: ['is_warmup'],
};

type GuardTx = {
  getOptional<T>(sql: string, args?: unknown[]): Promise<T | null>;
  getAll<T>(sql: string, args?: unknown[]): Promise<T[]>;
  execute(sql: string, args?: unknown[]): Promise<unknown>;
};
type GuardStore = { writeTransaction<T>(work: (tx: GuardTx) => Promise<T>): Promise<T> };
type SetProvenance = { id: string; user_id: string; exercise_id: string; workout_id: string; [key: string]: unknown };
const official = new Set<string>(exerciseCatalog.map(row => row.id));
const privateTables = new Set(['personal_exercises', 'personal_exercise_sets', 'personal_exercise_workouts', 'personal_set_overrides', 'exercise_recovery', 'exercise_migration', 'exercise_changes', 'exercise_kind_locks', 'exercise_deleted_owners', 'workout_sync_provenance']);

/** Classify a whole transaction before any network operation. Unknown rows stay queued. */
export async function guardExerciseTransaction(store: GuardStore, owner: string, operations: readonly CrudEntry[], active: () => boolean): Promise<boolean[]> {
  if (!owner || !active()) throw new Error('Account changed.');
  return store.writeTransaction(async tx => {
    const assertOwner = () => { if (!active()) throw new Error('Account changed.'); };
    assertOwner();
    const queuePayload = JSON.stringify(operations.map(op => op.toJSON()));
    await tx.execute('INSERT OR IGNORE INTO exercise_recovery (id, owner_id, database_owner, source, source_id, payload) VALUES (?, ?, ?, ?, ?, ?)',
      [JSON.stringify(['upload', owner, queuePayload]), owner, owner, 'queue', String(operations[0]?.transactionId ?? operations[0]?.clientId ?? ''), queuePayload]);
    const setKinds = new Map<number, { personal: boolean; set: SetProvenance }>();
    for (let index = 0; index < operations.length; index++) {
      const op = operations[index];
      if (op.table !== 'workout_sets') continue;
      const cached = await tx.getOptional<SetProvenance>('SELECT * FROM workout_sets WHERE id = ?', [op.id]);
      if (cached && cached.user_id !== owner) throw new Error('Set ownership is unresolved.');
      const preserved = await tx.getAll<{ payload: string }>("SELECT payload FROM exercise_recovery WHERE source = 'set' AND source_id = ? AND owner_id = ? AND database_owner = ?", [op.id, owner, owner]);
      const oldRows = preserved.map(row => JSON.parse(row.payload) as SetProvenance).filter(row => row.id === op.id && row.user_id === owner);
      const candidates = [cached, ...oldRows].filter((row): row is SetProvenance => !!row && row.user_id === owner);
      const supplied = op.opData ?? {};
      if (supplied.user_id && supplied.user_id !== owner) throw new Error('Set ownership is unresolved.');
      const exerciseId = typeof supplied.exercise_id === 'string' ? supplied.exercise_id : candidates[0]?.exercise_id;
      const workoutId = typeof supplied.workout_id === 'string' ? supplied.workout_id : candidates[0]?.workout_id;
      if (!exerciseId || !workoutId || candidates.some(row => row.exercise_id !== exerciseId || row.workout_id !== workoutId)) throw new Error('Set provenance is unresolved.');
      const local = !!await tx.getOptional('SELECT id FROM personal_exercises WHERE id = ?', [exerciseId]);
      const shared = official.has(exerciseId) || !!await tx.getOptional('SELECT id FROM exercises WHERE id = ? AND owner_id IS NULL', [exerciseId]);
      if (local === shared) throw new Error('Exercise provenance is unresolved.');
      const set = cached && cached.user_id === owner ? cached : candidates[0];
      if (local && !set) throw new Error('Personal set needs recovery.');
      if (local && op.op !== UpdateType.DELETE && !cached) throw new Error('Personal set needs recovery.');
      setKinds.set(index, { personal: local, set: set ?? { id: op.id, user_id: owner, exercise_id: exerciseId, workout_id: workoutId } });
    }
    const send: boolean[] = [];
    for (let index = 0; index < operations.length; index++) {
      const op = operations[index];
      if (privateTables.has(op.table)) throw new Error('Private data cannot be uploaded.');
      if (op.table === 'exercises') {
        const marker = await tx.getOptional('SELECT id FROM exercise_migration WHERE owner_id = ? AND legacy_id = ? AND version = 1', [owner, op.id]);
        if (!marker || op.op === UpdateType.DELETE) throw new Error('Exercise change needs recovery.');
        send.push(false); continue;
      }
      const classification = setKinds.get(index);
      if (classification) {
        if (!classification.personal) { send.push(true); continue; }
        const row = classification.set;
        if (op.op === UpdateType.DELETE) {
          await tx.execute('INSERT OR IGNORE INTO personal_set_overrides (id, owner_id, set_id, deleted, payload) VALUES (?, ?, ?, 1, NULL)', [JSON.stringify([owner, op.id]), owner, op.id]);
        } else {
          await tx.execute('INSERT OR IGNORE INTO personal_exercise_sets (id, owner_id, workout_id, exercise_id, payload) VALUES (?, ?, ?, ?, ?)', [row.id, owner, row.workout_id, row.exercise_id, JSON.stringify(row)]);
        }
        send.push(false); continue;
      }
      if (op.table === 'workouts') {
        if (op.opData?.user_id && op.opData.user_id !== owner) throw new Error('Workout ownership is unresolved.');
        const row = await tx.getOptional<{ id: string; user_id: string; plan_id: string | null }>('SELECT * FROM workouts WHERE id = ?', [op.id]);
        const local = await tx.getOptional<{ owner_id: string }>('SELECT owner_id FROM personal_exercise_workouts WHERE id = ?', [op.id]);
        const provenance = await tx.getOptional<{ classification: string }>('SELECT classification FROM workout_sync_provenance WHERE id = ? AND owner_id = ?', [op.id, owner]);
        const referenced = [...setKinds.values()].filter(value => value.set.workout_id === op.id);
        const hasPersonal = (local?.owner_id === owner) || provenance?.classification === 'personal' || referenced.some(value => value.personal);
        const hasShared = referenced.some(value => !value.personal) || !!await tx.getOptional('SELECT ws.id FROM workout_sets ws JOIN exercises e ON e.id = ws.exercise_id AND e.owner_id IS NULL WHERE ws.workout_id = ? LIMIT 1', [op.id]);
        if ((local && local.owner_id !== owner) || (provenance && !['personal', 'shared_or_ordinary'].includes(provenance.classification)) || (provenance?.classification === 'personal' && (hasShared || !!row?.plan_id))) throw new Error('Workout provenance is unresolved.');
        if (hasPersonal && !hasShared && !row?.plan_id) {
          if (!local && (!row || row.user_id !== owner || op.op === UpdateType.DELETE)) throw new Error('Workout needs recovery.');
          if (!local && row) await tx.execute('INSERT OR IGNORE INTO personal_exercise_workouts (id, owner_id, payload) VALUES (?, ?, ?)', [op.id, owner, JSON.stringify(row)]);
          send.push(false); continue;
        }
        if ((!row || row.user_id !== owner) || (!hasShared && !row.plan_id && provenance?.classification !== 'shared_or_ordinary')) throw new Error('Workout provenance is unresolved.');
      }
      send.push(true);
    }
    assertOwner();
    return send;
  });
}

function toServerRow(op: CrudEntry): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(op.opData ?? {})) {
    // On insert, leave empty columns out so Postgres defaults apply (created_at, ...).
    if (op.op === UpdateType.PUT && value === null) continue;
    row[key] = value;
  }
  for (const column of BOOLEAN_COLUMNS[op.table as TableName] ?? []) {
    if (typeof row[column] === 'number') row[column] = row[column] === 1;
  }
  return row;
}

async function applyOperation(op: CrudEntry) {
  const table = supabase.from(op.table as TableName);
  const row = toServerRow(op) as never;
  switch (op.op) {
    case UpdateType.PUT:
      return table.upsert({ ...(row as object), id: op.id } as never);
    case UpdateType.PATCH:
      return table.update(row).eq('id', op.id);
    case UpdateType.DELETE:
      return table.delete().eq('id', op.id);
  }
}

export async function processGuardedTransaction(store: GuardStore, owner: string, operations: readonly CrudEntry[], active: () => boolean,
  send: (op: CrudEntry) => Promise<{ error?: unknown } | undefined>, complete: () => Promise<void>) {
  const allowed = await guardExerciseTransaction(store, owner, operations, active);
  for (const [index, op] of operations.entries()) {
    if (!active()) throw new Error('Account changed.');
    if (!allowed[index]) continue;
    const result = await send(op);
    if (result?.error) throw result.error;
  }
  if (!active()) throw new Error('Account changed.');
  await complete();
}

/**
 * Upload side: local changes are sent to Supabase with the user's session,
 * so the same security rules (RLS) apply as for any other request.
 * One local transaction at a time, in order.
 */
export const uploadChanges: MutationUploader = async ({ database }) => {
  for (;;) {
    const transaction = await database.getNextCrudTransaction();
    if (!transaction) return;

    const session = await supabase.auth.getSession();
    if (session.error) throw session.error;
    const owner = session.data.session?.user.id;
    if (!owner || getCurrentAuthOwner() !== owner) throw new Error('Account changed.');
    await processGuardedTransaction(database as unknown as GuardStore, owner, transaction.crud, () => getCurrentAuthOwner() === owner,
      applyOperation, () => transaction.complete());
  }
};
