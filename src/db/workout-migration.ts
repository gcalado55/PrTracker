import { exerciseCatalog } from '../features/exercises/catalog.generated';

/** IDs combine scope and stable identity to avoid cross-account collisions. */
export const scopedWorkoutId = (scope: string, stableId: string) => JSON.stringify([scope, stableId]);

/** Local control IDs include the scope so independent accounts cannot alias. */
export const workoutControlId = (scope: string, kind: string) => JSON.stringify([scope, kind]);

type Store = { writeTransaction<T>(work: (tx: { execute(sql: string, args?: unknown[]): Promise<unknown> }) => Promise<T>): Promise<T> };
export async function initializeWorkoutScope(store: Store, scope: string) {
  if (!scope || (scope !== 'guest' && !/^account:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(scope))) throw new Error('Invalid workout scope.');
  await store.writeTransaction(async tx => {
    await tx.execute('INSERT OR IGNORE INTO local_workout_control (id, scope, kind, payload, revision) VALUES (?, ?, ?, ?, ?)',
      [workoutControlId(scope, 'schema'), scope, 'schema', JSON.stringify({version: 1}), 1]);
  });
}

type Row = Record<string, unknown>;
type ReadTx = { getAll<T>(sql: string, args?: unknown[]): Promise<T[]>; execute(sql: string, args?: unknown[]): Promise<unknown> };
type ReadStore = { writeTransaction<T>(work: (tx: ReadTx) => Promise<T>): Promise<T> };

/** Snapshot replica graphs before a transition can clear them. Unverified rows
 * remain private recovery records and are never assigned to a guest. */
export async function preserveWorkoutGraphs(store: ReadStore, databaseOwner: string | null, current: () => boolean) {
  await store.writeTransaction(async tx => {
    const deleted = new Set((await tx.getAll<{ id: string }>('SELECT id FROM exercise_deleted_owners')).map(row => row.id));
    for (const [source, sql, ownerField] of [
      ['workout_plan', 'SELECT * FROM plans', 'owner_id'],
      ['workout_plan_item', 'SELECT * FROM plan_exercises', 'owner_id'],
      ['workout_session', 'SELECT * FROM workouts', 'user_id'],
      ['workout_set', 'SELECT * FROM workout_sets', 'user_id'],
    ] as const) {
      const rows = await tx.getAll<Row>(sql);
      for (const row of rows) {
        if (!current()) throw new Error('Account changed during workout preservation.');
        if (typeof row.id !== 'string') continue;
        const owner = typeof row[ownerField] === 'string' ? row[ownerField] : null;
        if (owner && deleted.has(owner)) continue;
        const payload = JSON.stringify(row);
        const key = JSON.stringify([source, owner, databaseOwner, row.id, payload]);
        await tx.execute('INSERT OR IGNORE INTO exercise_recovery (id, owner_id, database_owner, source, source_id, payload) VALUES (?, ?, ?, ?, ?, ?)',
          [key, owner, databaseOwner, source, row.id, payload]);
      }
    }
    if (!current()) throw new Error('Account changed during workout preservation.');
  });
}

type ImportTx = ReadTx & { getOptional<T>(sql: string, args?: unknown[]): Promise<T | null> };
type ImportStore = { writeTransaction<T>(work: (tx: ImportTx) => Promise<T>): Promise<T> };
type RecoveryRow = { source: string; source_id: string; payload: string };

/** Import only uniquely verified private legacy templates. Replica-only shared
 * templates remain live, and ambiguous snapshots stay in recovery. */
export async function importPrivateWorkoutTemplates(store: ImportStore, owner: string, databaseOwner: string | null, current: () => boolean) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner) || databaseOwner !== owner || !current()) throw new Error('Account changed during workout import.');
  const scope = `account:${owner.toLowerCase()}`;
  return store.writeTransaction(async tx => {
    const assertCurrent = () => { if (!current()) throw new Error('Account changed during workout import.'); };
    const rows = await tx.getAll<RecoveryRow>("SELECT source, source_id, payload FROM exercise_recovery WHERE owner_id = ? AND database_owner = ? AND source IN ('workout_plan', 'workout_plan_item')", [owner, owner]);
    const groups = new Map<string, RecoveryRow[]>();
    for (const row of rows) { const key = JSON.stringify([row.source, row.source_id]); groups.set(key, [...(groups.get(key) ?? []), row]); }
    const unique = new Map<string, Row>();
    const conflicts = new Set<string>();
    for (const [key, group] of groups) {
      if (new Set(group.map(row => row.payload)).size !== 1) { conflicts.add(key); continue; }
      try { unique.set(key, JSON.parse(group[0].payload) as Row); } catch { conflicts.add(key); }
    }
    let unresolved = conflicts.size;
    for (const row of rows.filter(value => value.source === 'workout_plan')) {
      assertCurrent();
      const parent = unique.get(JSON.stringify(['workout_plan', row.source_id]));
      if (!parent) continue;
      if (parent.id !== row.source_id || parent.owner_id !== owner || typeof parent.name !== 'string') { unresolved++; continue; }
      if (typeof parent.created_at !== 'string' || typeof parent.updated_at !== 'string' || typeof parent.weekdays !== 'number') { unresolved++; continue; }
      const marker = workoutControlId(scope, `legacy-template:${row.source_id}`);
      if (await tx.getOptional('SELECT id FROM local_workout_control WHERE id = ?', [marker])) continue;
      // A conflicting child cannot be safely attached or silently omitted.
      const childRows = rows.filter(value => value.source === 'workout_plan_item');
      let ambiguous = false;
      for (const child of childRows) if (conflicts.has(JSON.stringify([child.source, child.source_id]))) {
        try { if ((JSON.parse(child.payload) as Row).plan_id === parent.id) ambiguous = true; } catch { ambiguous = true; }
      }
      const children = childRows.map(child => unique.get(JSON.stringify([child.source, child.source_id])))
        .filter((child): child is Row => !!child && child.plan_id === parent.id);
      if (ambiguous || children.some(child => child.owner_id !== owner || typeof child.id !== 'string' || typeof child.exercise_id !== 'string' || typeof child.position !== 'number')) { unresolved++; continue; }
      const items: { row: Row; origin: string; name: string; kind: string }[] = [];
      for (const child of children) {
        const personal = await tx.getOptional<{ name: string; kind: string | null }>('SELECT name, kind FROM personal_exercises WHERE id = ?', [child.exercise_id]);
        const downloaded = await tx.getOptional<{ name: string; kind: string | null }>('SELECT name, kind FROM exercises WHERE id = ? AND owner_id IS NULL', [child.exercise_id]);
        const shared = downloaded ?? exerciseCatalog.find(entry => entry.id === child.exercise_id) ?? null;
        if (!!personal === !!shared) { ambiguous = true; break; }
        const definition = personal ?? shared!;
        items.push({ row: child, origin: personal ? 'personal' : 'shared', name: definition.name, kind: definition.kind ?? 'unknown' });
      }
      if (ambiguous) { unresolved++; continue; }
      if (!items.some(item => item.origin === 'personal')) continue;
      const templateId = scopedWorkoutId(scope, row.source_id);
      if (await tx.getOptional('SELECT id FROM local_workout_templates WHERE id = ?', [templateId])) { unresolved++; continue; }
      let collision = false;
      for (const item of items) if (await tx.getOptional('SELECT id FROM local_workout_template_items WHERE id = ?', [scopedWorkoutId(scope, String(item.row.id))])) collision = true;
      if (collision) { unresolved++; continue; }
      const stamp = parent.created_at;
      const updated = parent.updated_at;
      await tx.execute('INSERT OR IGNORE INTO local_workout_templates (id, scope, stable_id, name, weekdays, revision, created_at, updated_at, legacy_payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [templateId, scope, row.source_id, parent.name, parent.weekdays, 1, stamp, updated, JSON.stringify(parent)]);
      for (const item of items) {
        const child = item.row;
        await tx.execute('INSERT OR IGNORE INTO local_workout_template_items (id, scope, stable_id, template_id, position, exercise_id, origin, name, kind, set_count, min_reps, max_reps, target_kg, legacy_payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [scopedWorkoutId(scope, String(child.id)), scope, child.id, row.source_id, child.position, child.exercise_id, item.origin, item.name, item.kind, child.target_sets ?? null, child.target_reps_min ?? null, child.target_reps_max ?? null, child.target_weight_kg ?? null, JSON.stringify(child)]);
      }
      await tx.execute('INSERT INTO local_workout_control (id, scope, kind, payload, revision) VALUES (?, ?, ?, ?, ?)', [marker, scope, 'legacy-template-import', JSON.stringify({sourceId: row.source_id}), 1]);
    }
    assertCurrent();
    return { unresolved };
  });
}

type PrivatePayload = { id: string; owner_id: string; payload: string; workout_id?: string; exercise_id?: string };
type OverrideRow = { set_id: string; deleted: number; payload: string | null };
/** Import verified finished private graphs; incomplete and conflicting graphs
 * remain in their original recovery stores for later reconciliation. */
export async function importPrivateWorkoutSessions(store: ImportStore, owner: string, databaseOwner: string | null, current: () => boolean) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner) || databaseOwner !== owner || !current()) throw new Error('Account changed during workout import.');
  const scope = `account:${owner.toLowerCase()}`;
  return store.writeTransaction(async tx => {
    const assertCurrent = () => { if (!current()) throw new Error('Account changed during workout import.'); };
    const snapshots = await tx.getAll<RecoveryRow>("SELECT source, source_id, payload FROM exercise_recovery WHERE owner_id = ? AND database_owner = ? AND source IN ('workout_session', 'workout_set', 'workout', 'set')", [owner, owner]);
    const privateParents = await tx.getAll<PrivatePayload>('SELECT id, owner_id, payload FROM personal_exercise_workouts WHERE owner_id = ?', [owner]);
    const privateSets = await tx.getAll<PrivatePayload>('SELECT id, owner_id, workout_id, exercise_id, payload FROM personal_exercise_sets WHERE owner_id = ?', [owner]);
    const overrides = await tx.getAll<OverrideRow>('SELECT set_id, deleted, payload FROM personal_set_overrides WHERE owner_id = ?', [owner]);
    let unresolved = 0;
    const parse = (payload: string): Row | null => { try { const value = JSON.parse(payload); return value && typeof value === 'object' ? value as Row : null; } catch { return null; } };
    const parentIds = new Set(privateParents.map(row => row.id));
    for (const row of privateSets) if (row.workout_id) parentIds.add(row.workout_id);
    for (const parentId of parentIds) {
      assertCurrent();
      const marker = workoutControlId(scope, `legacy-session:${parentId}`);
      if (await tx.getOptional('SELECT id FROM local_workout_control WHERE id = ?', [marker])) continue;
      const localParent = privateParents.find(row => row.id === parentId);
      const candidates = snapshots.filter(row => (row.source === 'workout_session' || row.source === 'workout') && row.source_id === parentId);
      const payloads = localParent ? [localParent.payload] : [...new Set(candidates.map(row => row.payload))];
      if (payloads.length !== 1) { unresolved++; continue; }
      const parent = parse(payloads[0]);
      if (!parent || parent.id !== parentId || parent.user_id !== owner || typeof parent.name !== 'string' || typeof parent.started_at !== 'string' || typeof parent.ended_at !== 'string') { unresolved++; continue; }
      const sets = new Map<string, Row>();
      let ambiguous = false;
      for (const recovery of snapshots.filter(row => (row.source === 'workout_set' || row.source === 'set'))) {
        const value = parse(recovery.payload);
        if (!value || value.workout_id !== parentId) continue;
        if (value.id !== recovery.source_id || value.user_id !== owner) { ambiguous = true; break; }
        const prior = sets.get(recovery.source_id);
        if (prior && JSON.stringify(prior) !== JSON.stringify(value)) { ambiguous = true; break; }
        sets.set(recovery.source_id, value);
      }
      for (const saved of privateSets.filter(row => row.workout_id === parentId)) {
        const value = parse(saved.payload);
        if (!value || value.id !== saved.id || value.user_id !== owner || value.workout_id !== parentId || value.exercise_id !== saved.exercise_id) { ambiguous = true; break; }
        const definition = await tx.getOptional('SELECT id FROM personal_exercises WHERE id = ?', [saved.exercise_id]);
        const collision = await tx.getOptional('SELECT id FROM exercises WHERE id = ? AND owner_id IS NULL', [saved.exercise_id]);
        if (!definition || collision || exerciseCatalog.some(entry => entry.id === saved.exercise_id)) { ambiguous = true; break; }
        sets.set(saved.id, value);
      }
      const hadSets = sets.size > 0;
      const tombstones: string[] = [];
      for (const override of overrides) if (sets.has(override.set_id)) {
        if (override.deleted) { sets.delete(override.set_id); tombstones.push(override.set_id); continue; }
        const value = override.payload && parse(override.payload);
        const original = sets.get(override.set_id)!;
        if (!value || value.id !== override.set_id || value.user_id !== owner || value.workout_id !== parentId || value.exercise_id !== original.exercise_id) { ambiguous = true; break; }
        sets.set(override.set_id, value);
      }
      if (ambiguous || !hadSets) { unresolved++; continue; }
      const ordered = [...sets.values()];
      if (ordered.some(row => typeof row.id !== 'string' || typeof row.exercise_id !== 'string' || typeof row.position !== 'number')) { unresolved++; continue; }
      ordered.sort((a, b) => Number(a.position) - Number(b.position) || String(a.id).localeCompare(String(b.id)));
      const items: { id: string; exerciseId: string; name: string; kind: string; origin: string; sets: Row[] }[] = [];
      for (const set of ordered) {
        const exerciseId = String(set.exercise_id);
        const personal = await tx.getOptional<{ name: string; kind: string | null }>('SELECT name, kind FROM personal_exercises WHERE id = ?', [exerciseId]);
        const downloaded = await tx.getOptional<{ name: string; kind: string | null }>('SELECT name, kind FROM exercises WHERE id = ? AND owner_id IS NULL', [exerciseId]);
        const shared = downloaded ?? exerciseCatalog.find(entry => entry.id === exerciseId) ?? null;
        if (!!personal === !!shared) { ambiguous = true; break; }
        const previous = items[items.length - 1];
        if (previous?.exerciseId === exerciseId) previous.sets.push(set);
        else {
          if (items.some(item => item.exerciseId === exerciseId)) { ambiguous = true; break; }
          const definition = personal ?? shared!;
          items.push({ id: `legacy-item:${parentId}:${set.id}`, exerciseId, name: definition.name, kind: definition.kind ?? 'unknown', origin: personal ? 'personal' : 'shared', sets: [set] });
        }
      }
      if (ambiguous || (items.length > 0 && !items.some(item => item.origin === 'personal') && !privateSets.some(row => row.workout_id === parentId))) { unresolved++; continue; }
      const sessionId = scopedWorkoutId(scope, parentId);
      if (await tx.getOptional('SELECT id FROM local_workout_sessions WHERE id = ?', [sessionId])) { unresolved++; continue; }
      for (const item of items) {
        if (await tx.getOptional('SELECT id FROM local_workout_session_items WHERE id = ?', [scopedWorkoutId(scope, item.id)])) ambiguous = true;
        for (const set of item.sets) if (await tx.getOptional('SELECT id FROM local_workout_slots WHERE id = ?', [scopedWorkoutId(scope, String(set.id))])) ambiguous = true;
      }
      if (ambiguous) { unresolved++; continue; }
      await tx.execute('INSERT INTO local_workout_sessions (id, scope, stable_id, source_template_id, source_revision, name, state, revision, started_at, ended_at, legacy_payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [sessionId, scope, parentId, parent.plan_id ?? null, null, parent.name, 'completed', 1, parent.started_at, parent.ended_at, JSON.stringify(parent)]);
      for (const [position, item] of items.entries()) {
        await tx.execute('INSERT INTO local_workout_session_items (id, scope, stable_id, session_id, position, exercise_id, origin, name, kind, set_count, min_reps, max_reps, target_kg, legacy_payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [scopedWorkoutId(scope, item.id), scope, item.id, parentId, position, item.exerciseId, item.origin, item.name, item.kind, item.sets.length, null, null, null, null]);
        for (const [slotPosition, set] of item.sets.entries()) {
          await tx.execute('INSERT INTO local_workout_slots (id, scope, stable_id, item_id, position, reps, weight_kg, completed_at, legacy_payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [scopedWorkoutId(scope, String(set.id)), scope, set.id, item.id, slotPosition, set.reps ?? null, set.weight_kg ?? null, set.completed_at ?? null, JSON.stringify(set)]);
        }
      }
      for (const setId of tombstones) await tx.execute('INSERT OR IGNORE INTO local_workout_control (id, scope, kind, payload, revision) VALUES (?, ?, ?, ?, ?)', [workoutControlId(scope, `legacy-set-tombstone:${setId}`), scope, 'legacy-set-tombstone', JSON.stringify({sessionId: parentId, setId}), 1]);
      await tx.execute('INSERT INTO local_workout_control (id, scope, kind, payload, revision) VALUES (?, ?, ?, ?, ?)', [marker, scope, 'legacy-session-import', JSON.stringify({sourceId: parentId}), 1]);
    }
    assertCurrent();
    return { unresolved };
  });
}
