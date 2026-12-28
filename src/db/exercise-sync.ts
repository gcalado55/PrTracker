import type { Transaction } from '../features/exercises/exercise-repository';

/** Serializes database ownership transitions; newer requests suppress stale work. */
export function createOwnerTransitions(operations: {
  readOwner: () => Promise<string | null>;
  prepare?: (existing: string | null, owner: string | null, current: () => boolean) => Promise<void>;
  clear: () => Promise<void>;
  writeOwner: (owner: string | null) => Promise<void>;
  initialize: (owner: string, current: () => boolean) => Promise<void>;
}) {
  let sequence = 0;
  let queue: Promise<void> = Promise.resolve();
  function transition(owner: string | null): Promise<boolean> {
    const generation = ++sequence;
    let applied = false;
    const run = async () => {
      if (generation !== sequence) return;
      const existing = await operations.readOwner();
      if (generation !== sequence) return;
      await operations.prepare?.(existing, owner, () => generation === sequence);
      if (generation !== sequence) return;
      if (existing && existing !== owner) await operations.clear();
      if (generation !== sequence) return;
      await operations.writeOwner(owner);
      if (generation !== sequence) return;
      if (owner) await operations.initialize(owner, () => generation === sequence);
      if (generation !== sequence) return;
      applied = true;
    };
    const result = queue.then(run);
    queue = result.catch(() => {});
    return result.then(() => applied);
  }
  function exclusive<T>(work: () => Promise<T>): Promise<T> {
    const result = queue.then(work);
    queue = result.then(() => {}, () => {});
    return result;
  }
  return { transition, exclusive };
}

export async function purgeOwnerChanges(store: Pick<Transaction, 'execute'>, owner: string) {
  if (!owner) throw new Error('Account is required.');
  await store.execute('DELETE FROM exercise_changes WHERE owner_id = ?', [owner]);
  await store.execute('DELETE FROM exercise_recovery WHERE owner_id = ? AND source <> ?', [owner, 'queue']);
  await store.execute('DELETE FROM exercise_migration WHERE owner_id = ?', [owner]);
  await store.execute('DELETE FROM personal_exercise_sets WHERE owner_id = ?', [owner]);
  await store.execute('DELETE FROM personal_exercise_workouts WHERE owner_id = ?', [owner]);
  await store.execute('DELETE FROM personal_set_overrides WHERE owner_id = ?', [owner]);
  await store.execute('DELETE FROM workout_sync_provenance WHERE owner_id = ?', [owner]);
}

