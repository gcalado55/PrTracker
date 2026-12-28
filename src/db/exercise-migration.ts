import { compareVersion, validateExercise } from '../features/exercises/exercise-model';
import type { Exercise } from '../features/exercises/exercise-model';
import { exerciseCatalog } from '../features/exercises/catalog.generated';

type Row = Record<string, unknown>;
type Tx = {
  getAll<T>(sql: string, parameters?: unknown[]): Promise<T[]>;
  getOptional<T>(sql: string, parameters?: unknown[]): Promise<T | null>;
  execute(sql: string, parameters?: unknown[]): Promise<unknown>;
};
export type MigrationStore = { writeTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> };
type Recovery = { owner_id: string | null; source: string; source_id: string; payload: string };

/** Preserve before connecting or clearing. Recovery is private and never queried as a library. */
export async function preserveExerciseData(store: MigrationStore, databaseOwner: string | null, queue: unknown[]) {
  await store.writeTransaction(async tx => {
    const deleted = new Set((await tx.getAll<{ id: string }>('SELECT id FROM exercise_deleted_owners')).map(row => row.id));
    const sources: [string, Row[]][] = [
      ['exercise', await tx.getAll<Row>('SELECT * FROM exercises WHERE owner_id IS NOT NULL')],
      ['set', await tx.getAll<Row>('SELECT * FROM workout_sets')],
      ['workout', await tx.getAll<Row>('SELECT * FROM workouts')],
      ['queue', queue.map((value, index) => ({ id: String(index), value }))],
    ];
    for (const [source, rows] of sources) for (const row of rows) {
      const owner = source === 'exercise' ? row.owner_id : source === 'queue' ? databaseOwner : row.user_id;
      if (typeof owner === 'string' && deleted.has(owner)) continue;
      const payload = JSON.stringify(row);
      const sourceId = String(row.id);
      // Including the payload preserves prior observations if a replica later changes.
      const key = JSON.stringify([source, owner ?? null, databaseOwner, sourceId, payload]);
      await tx.execute('INSERT OR IGNORE INTO exercise_recovery (id, owner_id, database_owner, source, source_id, payload) VALUES (?, ?, ?, ?, ?, ?)',
        [key, typeof owner === 'string' ? owner : null, databaseOwner, source, sourceId, payload]);
    }
  });
}

/** Convert only a verified owner and keep the private originals for retry/recovery. */
export async function migrateExerciseDefinitions(store: MigrationStore, owner: string, databaseOwner: string | null, isCurrent: () => boolean) {
  if (!owner || databaseOwner !== owner || !isCurrent()) return { unresolved: 0 };
  return store.writeTransaction(async tx => {
    const assertCurrent = () => { if (!isCurrent()) throw new Error('Account changed during migration.'); };
    assertCurrent();
    if (await tx.getOptional('SELECT id FROM exercise_deleted_owners WHERE id = ?', [owner])) return { unresolved: 0 };
    const recovered = await tx.getAll<Recovery>("SELECT owner_id, source, source_id, payload FROM exercise_recovery WHERE owner_id = ? AND database_owner = ? AND source = 'exercise'", [owner, owner]);
    const changes = await tx.getAll<Exercise>('SELECT exercise_id AS id, owner_id, name, body_region, muscle, equipment, kind, archived_at, edited_at, edit_id FROM exercise_changes WHERE owner_id = ?', [owner]);
    const groups = new Map<string, { row: Exercise; change: boolean }[]>();
    for (const item of recovered) {
      const row = JSON.parse(item.payload) as Exercise;
      if (row.owner_id !== owner || row.id !== item.source_id) continue;
      groups.set(row.id, [...(groups.get(row.id) ?? []), { row, change: false }]);
    }
    for (const row of changes) groups.set(row.id, [...(groups.get(row.id) ?? []), { row, change: true }]);
    const official = new Set<string>(exerciseCatalog.map(row => row.id));
    const conflictingKinds = new Set([...groups].filter(([, entries]) => new Set(entries.map(entry => entry.row.kind)).size > 1).map(([id]) => id));
    let unresolved = 0;
    for (const [id, entries] of groups) {
      assertCurrent();
      const marker = JSON.stringify([1, owner, id]);
      if (await tx.getOptional('SELECT id FROM exercise_migration WHERE id = ?', [marker])) continue;
      if (official.has(id) || await tx.getOptional('SELECT id FROM exercises WHERE id = ? AND owner_id IS NULL', [id]) || await tx.getOptional('SELECT id FROM personal_exercises WHERE id = ?', [id])) { unresolved++; continue; }
      const validVersion = (row: Exercise) => (!row.edited_at && !row.edit_id) || (!!row.edited_at && !!row.edit_id && Number.isFinite(Date.parse(row.edited_at)));
      if (entries.some(entry => !validVersion(entry.row))) { unresolved++; continue; }
      entries.sort((a, b) => compareVersion(a.row, b.row) || Number(a.change) - Number(b.change));
      const winner = entries[entries.length - 1].row;
      const peers = entries.filter(entry => compareVersion(entry.row, winner) === 0 && entry.change === entries[entries.length - 1].change);
      const fields = (row: Exercise) => JSON.stringify([row.name, row.body_region, row.muscle, row.equipment, row.kind, row.archived_at]);
      if (peers.some(entry => fields(entry.row) !== fields(winner))) { unresolved++; continue; }
      try { validateExercise(winner); } catch { unresolved++; continue; }
      const value = validateExercise(winner);
      await tx.execute('INSERT INTO personal_exercises (id, name, body_region, muscle, equipment, kind, archived_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, value.name, value.body_region, value.muscle, value.equipment, value.kind, winner.archived_at]);
      const saved = await tx.getOptional<Exercise>('SELECT id, name, body_region, muscle, equipment, kind, archived_at FROM personal_exercises WHERE id = ?', [id]);
      if (!saved || saved.id !== id || fields(saved) !== fields({ ...winner, ...value })) throw new Error('Could not verify migration.');
      await tx.execute('INSERT INTO exercise_migration (id, owner_id, legacy_id, version) VALUES (?, ?, ?, ?)', [marker, owner, id, 1]);
    }
    const sets = await tx.getAll<Recovery>("SELECT owner_id, source, source_id, payload FROM exercise_recovery WHERE owner_id = ? AND database_owner = ? AND source = 'set'", [owner, owner]);
    const workouts = await tx.getAll<Recovery>("SELECT owner_id, source, source_id, payload FROM exercise_recovery WHERE owner_id = ? AND database_owner = ? AND source = 'workout'", [owner, owner]);
    for (const item of sets) {
      assertCurrent();
      const set = JSON.parse(item.payload) as Row;
      if (set.user_id !== owner || set.id !== item.source_id || typeof set.exercise_id !== 'string' || typeof set.workout_id !== 'string') { unresolved++; continue; }
      if (sets.some(other => other.source_id === item.source_id && other.payload !== item.payload)) { unresolved++; continue; }
      const marker = JSON.stringify([1, owner, set.exercise_id]);
      if (!await tx.getOptional('SELECT id FROM exercise_migration WHERE id = ?', [marker])) continue;
      const matches = workouts.filter(candidate => candidate.source_id === set.workout_id);
      if (matches.length !== 1) { unresolved++; continue; }
      const workout = JSON.parse(matches[0].payload) as Row;
      if (workout.user_id !== owner) { unresolved++; continue; }
      const previousWorkout = await tx.getOptional<{ owner_id: string }>('SELECT owner_id FROM personal_exercise_workouts WHERE id = ?', [set.workout_id]);
      const previousSet = await tx.getOptional<{ owner_id: string }>('SELECT owner_id FROM personal_exercise_sets WHERE id = ?', [set.id]);
      if ((previousWorkout && previousWorkout.owner_id !== owner) || (previousSet && previousSet.owner_id !== owner)) { unresolved++; continue; }
      await tx.execute('INSERT OR IGNORE INTO personal_exercise_workouts (id, owner_id, payload) VALUES (?, ?, ?)', [set.workout_id, owner, matches[0].payload]);
      await tx.execute('INSERT OR IGNORE INTO personal_exercise_sets (id, owner_id, workout_id, exercise_id, payload) VALUES (?, ?, ?, ?, ?)', [set.id, owner, set.workout_id, set.exercise_id, item.payload]);
      const definition = await tx.getOptional<{ kind: string | null }>('SELECT kind FROM personal_exercises WHERE id = ?', [set.exercise_id]);
      const lock = await tx.getOptional<{ kind: string | null; unresolved: number }>('SELECT kind, unresolved FROM exercise_kind_locks WHERE id = ?', [set.exercise_id]);
      const conflict = conflictingKinds.has(set.exercise_id);
      if (conflict) unresolved++;
      if (!lock) await tx.execute('INSERT INTO exercise_kind_locks (id, kind, unresolved) VALUES (?, ?, ?)', [set.exercise_id, conflict ? null : definition?.kind ?? null, !conflict && definition?.kind ? 0 : 1]);
      else if (conflict || !definition?.kind || (lock.kind && lock.kind !== definition.kind)) await tx.execute('UPDATE exercise_kind_locks SET unresolved = 1 WHERE id = ?', [set.exercise_id]);
    }
    assertCurrent();
    return { unresolved };
  });
}
