type Row = Record<string, unknown> & { id: string };
type Tx = {
  getAll<T>(sql: string, parameters?: unknown[]): Promise<T[]>;
  getOptional<T>(sql: string, parameters?: unknown[]): Promise<T | null>;
  execute(sql: string, parameters?: unknown[]): Promise<unknown>;
};
type Store = { writeTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>; getAll<T>(sql: string, parameters?: unknown[]): Promise<T[]> };
type SetRow = Row & { user_id: string; workout_id: string; exercise_id: string };
type WorkoutRow = Row & { user_id: string };
type Stored = { id: string; payload: string };
type Override = { set_id: string; deleted: number; payload: string | null };

/** Private log operations always recheck the active account before commit. */
export function createPersonalExerciseLogs(store: Store, activeOwner: () => string | null) {
  const requireOwner = (owner: string) => { if (!owner || activeOwner() !== owner) throw new Error('Account changed. Try again.'); };
  async function saveSet(owner: string, set: SetRow, localWorkout?: WorkoutRow) {
    requireOwner(owner);
    if (set.user_id !== owner || !set.id || !set.workout_id || !set.exercise_id) throw new Error('Invalid set.');
    await store.writeTransaction(async tx => {
      requireOwner(owner);
      const definition = await tx.getOptional<{ kind: string | null; archived_at: string | null }>('SELECT kind, archived_at FROM personal_exercises WHERE id = ?', [set.exercise_id]);
      if (!definition || !definition.kind || definition.archived_at) throw new Error('Exercise is not available for logging.');
      const local = await tx.getOptional<{ owner_id: string }>('SELECT owner_id FROM personal_exercise_workouts WHERE id = ?', [set.workout_id]);
      const synced = await tx.getOptional<{ user_id: string }>('SELECT user_id FROM workouts WHERE id = ?', [set.workout_id]);
      if (localWorkout) {
        if (localWorkout.id !== set.workout_id || localWorkout.user_id !== owner || synced || (local && local.owner_id !== owner)) throw new Error('Invalid workout.');
        if (!local) await tx.execute('INSERT INTO personal_exercise_workouts (id, owner_id, payload) VALUES (?, ?, ?)', [localWorkout.id, owner, JSON.stringify(localWorkout)]);
      } else if ((!local || local.owner_id !== owner) && (!synced || synced.user_id !== owner)) throw new Error('Workout is unavailable.');
      const existing = await tx.getOptional<{ owner_id: string }>('SELECT owner_id FROM personal_exercise_sets WHERE id = ?', [set.id]);
      if (existing && existing.owner_id !== owner) throw new Error('Set is unavailable.');
      await tx.execute('INSERT OR REPLACE INTO personal_exercise_sets (id, owner_id, workout_id, exercise_id, payload) VALUES (?, ?, ?, ?, ?)', [set.id, owner, set.workout_id, set.exercise_id, JSON.stringify(set)]);
      await tx.execute('INSERT OR IGNORE INTO exercise_kind_locks (id, kind, unresolved) VALUES (?, ?, 0)', [set.exercise_id, definition.kind]);
      requireOwner(owner);
    });
  }
  async function overrideLegacy(owner: string, set: SetRow, deleted: boolean) {
    requireOwner(owner);
    if (set.user_id !== owner || !set.id || !set.exercise_id || !set.workout_id) throw new Error('Invalid set.');
    await store.writeTransaction(async tx => {
      requireOwner(owner);
      const definition = await tx.getOptional('SELECT id FROM personal_exercises WHERE id = ?', [set.exercise_id]);
      const cached = await tx.getOptional<{ user_id: string; exercise_id: string; workout_id: string }>('SELECT user_id, exercise_id, workout_id FROM workout_sets WHERE id = ?', [set.id]);
      const saved = await tx.getOptional<{ payload: string }>('SELECT payload FROM personal_exercise_sets WHERE id = ? AND owner_id = ?', [set.id, owner]);
      const original = cached ?? (saved ? JSON.parse(saved.payload) as SetRow : null);
      if (!definition || !original || original.user_id !== owner || original.exercise_id !== set.exercise_id || original.workout_id !== set.workout_id) throw new Error('Original set is unavailable.');
      const id = JSON.stringify([owner, set.id]);
      await tx.execute('INSERT OR REPLACE INTO personal_set_overrides (id, owner_id, set_id, deleted, payload) VALUES (?, ?, ?, ?, ?)', [id, owner, set.id, deleted ? 1 : 0, deleted ? null : JSON.stringify(set)]);
      requireOwner(owner);
    });
  }
  async function deleteLocal(owner: string, setId: string) {
    requireOwner(owner);
    await store.writeTransaction(async tx => {
      requireOwner(owner);
      const row = await tx.getOptional<{ workout_id: string }>('SELECT workout_id FROM personal_exercise_sets WHERE id = ? AND owner_id = ?', [setId, owner]);
      if (!row) throw new Error('Set is unavailable.');
      await tx.execute('DELETE FROM personal_exercise_sets WHERE id = ? AND owner_id = ?', [setId, owner]);
      const localRef = await tx.getOptional('SELECT id FROM personal_exercise_sets WHERE workout_id = ? LIMIT 1', [row.workout_id]);
      const syncedRef = await tx.getOptional('SELECT id FROM workout_sets WHERE workout_id = ? LIMIT 1', [row.workout_id]);
      if (!localRef && !syncedRef) await tx.execute('DELETE FROM personal_exercise_workouts WHERE id = ? AND owner_id = ?', [row.workout_id, owner]);
      requireOwner(owner);
    });
  }
  async function read(owner: string): Promise<SetRow[]> {
    requireOwner(owner);
    const [local, replica, overrides] = await Promise.all([
      store.getAll<Stored>('SELECT id, payload FROM personal_exercise_sets WHERE owner_id = ?', [owner]),
      store.getAll<SetRow>('SELECT ws.* FROM workout_sets ws JOIN personal_exercises e ON e.id = ws.exercise_id WHERE ws.user_id = ?', [owner]),
      store.getAll<Override>('SELECT set_id, deleted, payload FROM personal_set_overrides WHERE owner_id = ?', [owner]),
    ]);
    requireOwner(owner);
    const merged = new Map<string, SetRow>();
    for (const row of replica) if (row.user_id === owner) merged.set(row.id, row);
    for (const row of local) { const value = JSON.parse(row.payload) as SetRow; if (value.id === row.id && value.user_id === owner) merged.set(row.id, value); }
    for (const row of overrides) {
      if (row.deleted) merged.delete(row.set_id);
      else if (row.payload) { const value = JSON.parse(row.payload) as SetRow; if (value.id === row.set_id && value.user_id === owner) merged.set(row.set_id, value); }
    }
    return [...merged.values()];
  }
  return { saveSet, overrideLegacy, deleteLocal, read };
}

/** Transaction-level kind lock for both guest and account workout scopes. */
export async function ensurePersonalKindLock(tx: Pick<Tx, 'getOptional' | 'execute'>, exerciseId: string, expectedKind: string) {
  const definition = await tx.getOptional<{kind:string|null; archived_at:string|null}>('SELECT kind, archived_at FROM personal_exercises WHERE id = ?', [exerciseId]);
  if (!definition || definition.archived_at || definition.kind !== expectedKind) throw new Error('Personal exercise is unavailable or has changed.');
  const lock = await tx.getOptional<{kind:string|null; unresolved:number}>('SELECT kind, unresolved FROM exercise_kind_locks WHERE id = ?', [exerciseId]);
  if (lock && (lock.unresolved || lock.kind !== expectedKind)) throw new Error('Exercise kind needs recovery.');
  await tx.execute('INSERT OR IGNORE INTO exercise_kind_locks (id, kind, unresolved) VALUES (?, ?, 0)', [exerciseId, expectedKind]);
}
