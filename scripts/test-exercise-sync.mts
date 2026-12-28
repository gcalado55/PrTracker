import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) {
  if (specifier === '../features/exercises/exercise-model') return next('../features/exercises/exercise-model.ts', context);
  if (specifier === '../features/exercises/catalog.generated') return next('../features/exercises/catalog.generated.ts', context);
  if (specifier === '@/features/exercises/catalog.generated') return { url: new URL('../src/features/exercises/catalog.generated.ts', import.meta.url).href, shortCircuit: true };
  if (specifier === '@/lib/supabase') return { url: 'data:text/javascript,export const supabase = {};', shortCircuit: true };
  if (specifier === '@/features/auth/auth-provider') return { url: 'data:text/javascript,export const getCurrentAuthOwner = () => null;', shortCircuit: true };
  return next(specifier, context);
} });
const { createOwnerTransitions } = await import('../src/db/exercise-sync.ts');
let databaseOwner: string | null = null;
let visible = '';
const events: string[] = [];
let releaseClear: (() => void) | null = null;
let interrupt = false;
const transitions = createOwnerTransitions({
  async readOwner() { return databaseOwner; },
  async clear() { events.push('clear'); if (interrupt) await new Promise<void>(r => { releaseClear = r; }); },
  async writeOwner(value) { databaseOwner = value; events.push(`owner:${value}`); },
  async initialize(value) { events.push(`init:${value}`); visible = value; },
});
assert.equal(await transitions.transition('a'), true);
assert.equal(databaseOwner, 'a');
interrupt = true;
const toB = transitions.transition('b');
await new Promise(r => setTimeout(r, 0));
const backToA = transitions.transition('a');
(releaseClear as unknown as () => void)();
assert.equal(await toB, false);
interrupt = false;
assert.equal(await backToA, true);
assert.equal(visible, 'a');
assert.equal(events.includes('init:b'), false);
assert.equal(await transitions.transition(null), true);
assert.equal(databaseOwner, null);
assert.equal(await transitions.transition('b'), true);
assert.equal(visible, 'b');
let initializationFails = true;
const retryTransitions = createOwnerTransitions({
  async readOwner() { return null; }, async clear() {}, async writeOwner() {},
  async initialize() { if (initializationFails) throw new Error('initialization failed'); },
});
await assert.rejects(retryTransitions.transition('a'), /initialization failed/);
initializationFails = false;
assert.equal(await retryTransitions.transition('a'), true);
const ordered: string[] = [];
let failsPreservation = true;
const protectedTransitions = createOwnerTransitions({
  async readOwner() { return 'a'; },
  async prepare() { ordered.push('preserve'); if (failsPreservation) throw new Error('disk full'); },
  async clear() { ordered.push('clear'); }, async writeOwner() { ordered.push('owner'); }, async initialize() { ordered.push('connect'); },
});
await assert.rejects(protectedTransitions.transition('b'), /disk full/);
assert.deepEqual(ordered, ['preserve']);
failsPreservation = false;
await protectedTransitions.transition('b');
assert.deepEqual(ordered, ['preserve', 'preserve', 'clear', 'owner', 'connect']);
const local = new Map([['a', 'pending-a'], ['b', 'pending-b']]);
await transitions.exclusive(async () => { local.delete('a'); });
assert.equal(local.get('b'), 'pending-b');
console.log('Owner transition assertions passed');
const beforeLinked = events.filter(event => event === 'clear').length;
assert.equal(await transitions.transition('b'), true);
assert.equal(events.filter(event => event === 'clear').length, beforeLinked, 'linked session keeps the same owner without clearing');
assert.equal(local.get('b'), 'pending-b', 'ordinary account transitions preserve owner-local changes');
const { purgeOwnerChanges } = await import('../src/db/exercise-sync.ts');
const pendingByOwner = new Map([['a', 'draft-a'], ['b', 'draft-b']]);
const purgedTables: string[] = [];
await purgeOwnerChanges({ async execute(sql: string, args?: unknown[]) { purgedTables.push(sql.split(' ')[2]); assert.equal(args?.[0], 'a'); if (sql.includes('exercise_changes')) pendingByOwner.delete(String(args?.[0])); } }, 'a');
assert.deepEqual(purgedTables, ['exercise_changes', 'exercise_recovery', 'exercise_migration', 'personal_exercise_sets', 'personal_exercise_workouts', 'personal_set_overrides', 'workout_sync_provenance']);
assert.equal(pendingByOwner.has('a'), false); assert.equal(pendingByOwner.get('b'), 'draft-b');
// Migration uses a real SQLite transaction to exercise rollback and retry.
const { DatabaseSync } = await import('node:sqlite');
const { preserveExerciseData, migrateExerciseDefinitions } = await import('../src/db/exercise-migration.ts');
const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE exercises (id TEXT, owner_id TEXT, name TEXT, body_region TEXT, muscle TEXT, equipment TEXT, kind TEXT, archived_at TEXT, edited_at TEXT, edit_id TEXT);
CREATE TABLE workout_sets (id TEXT, user_id TEXT, exercise_id TEXT, workout_id TEXT);
CREATE TABLE workouts (id TEXT, user_id TEXT, plan_id TEXT);
CREATE TABLE exercise_changes (exercise_id TEXT, owner_id TEXT, name TEXT, body_region TEXT, muscle TEXT, equipment TEXT, kind TEXT, archived_at TEXT, edited_at TEXT, edit_id TEXT);
CREATE TABLE exercise_recovery (id TEXT PRIMARY KEY, owner_id TEXT, database_owner TEXT, source TEXT, source_id TEXT, payload TEXT);
CREATE TABLE personal_exercises (id TEXT PRIMARY KEY, name TEXT, body_region TEXT, muscle TEXT, equipment TEXT, kind TEXT, archived_at TEXT);
CREATE TABLE exercise_migration (id TEXT PRIMARY KEY, owner_id TEXT, legacy_id TEXT, version INTEGER);
CREATE TABLE personal_exercise_workouts (id TEXT PRIMARY KEY, owner_id TEXT, payload TEXT);
CREATE TABLE personal_exercise_sets (id TEXT PRIMARY KEY, owner_id TEXT, workout_id TEXT, exercise_id TEXT, payload TEXT);
CREATE TABLE personal_set_overrides (id TEXT PRIMARY KEY, owner_id TEXT, set_id TEXT, deleted INTEGER, payload TEXT);
CREATE TABLE workout_sync_provenance (id TEXT PRIMARY KEY, owner_id TEXT, classification TEXT);
CREATE TABLE exercise_kind_locks (id TEXT PRIMARY KEY, kind TEXT, unresolved INTEGER);
CREATE TABLE exercise_deleted_owners (id TEXT PRIMARY KEY);`);
const sqlStore = { async getAll<T>(sql: string, args: any[] = []) { return db.prepare(sql).all(...args) as T[]; }, async writeTransaction<T>(work: (tx: any) => Promise<T>): Promise<T> {
  db.exec('BEGIN');
  const tx = { async getAll(sql: string, args: any[] = []) { return db.prepare(sql).all(...args); },
    async getOptional(sql: string, args: any[] = []) { return db.prepare(sql).get(...args) ?? null; },
    async execute(sql: string, args: any[] = []) { return db.prepare(sql).run(...args); } };
  try { const value = await work(tx); db.exec('COMMIT'); return value; } catch (error) { db.exec('ROLLBACK'); throw error; }
} };
db.prepare('INSERT INTO exercises VALUES (?, ?, ?, NULL, NULL, NULL, ?, NULL, ?, ?)').run('legacy', 'a', 'Replica', 'weight_reps', '2026-01-01T00:00:00Z', 'a');
db.prepare('INSERT INTO exercises VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL)').run('other', 'b', 'Private');
db.prepare('INSERT INTO exercises VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL)').run('unversioned', 'a', 'Old replica');
db.prepare('INSERT INTO exercises VALUES (?, ?, ?, NULL, NULL, NULL, NULL, ?, ?, ?)').run('tie', 'a', 'Replica tie', '2026-01-04T00:00:00Z', '2026-01-04T00:00:00Z', 'z');
db.prepare('INSERT INTO exercise_changes VALUES (?, ?, ?, NULL, NULL, NULL, ?, NULL, ?, ?)').run('legacy', 'a', 'Later', 'weight_reps', '2026-01-02T00:00:00Z', 'b');
db.prepare('INSERT INTO exercise_changes VALUES (?, ?, ?, NULL, NULL, NULL, NULL, ?, ?, ?)').run('tie', 'a', 'Snapshot tie', '2026-01-05T00:00:00Z', '2026-01-04T00:00:00Z', 'z');
db.prepare('INSERT INTO workouts VALUES (?, ?, NULL)').run('workout', 'a');
db.prepare('INSERT INTO workout_sets VALUES (?, ?, ?, ?)').run('set', 'a', 'legacy', 'workout');
await preserveExerciseData(sqlStore, 'a', [{ transactionId: 1, operations: ['private'] }]);
db.exec('DELETE FROM exercises; DELETE FROM workout_sets; DELETE FROM workouts');
assert.equal((await migrateExerciseDefinitions(sqlStore, 'b', 'a', () => true)).unresolved, 0);
assert.equal(db.prepare('SELECT count(*) AS n FROM personal_exercises').get()!.n, 0);
await migrateExerciseDefinitions(sqlStore, 'a', 'a', () => false); // stale before starting is a no-op
assert.equal(db.prepare('SELECT count(*) AS n FROM personal_exercises').get()!.n, 0);
assert.equal((await migrateExerciseDefinitions(sqlStore, 'a', 'a', () => true)).unresolved, 0);
assert.equal(db.prepare('SELECT name FROM personal_exercises WHERE id = ?').get('legacy')!.name, 'Later');
assert.equal(db.prepare('SELECT name FROM personal_exercises WHERE id = ?').get('unversioned')!.name, 'Old replica');
assert.equal(db.prepare('SELECT name FROM personal_exercises WHERE id = ?').get('tie')!.name, 'Snapshot tie');
assert.equal(db.prepare('SELECT archived_at FROM personal_exercises WHERE id = ?').get('tie')!.archived_at, '2026-01-05T00:00:00Z');
assert.equal(db.prepare('SELECT count(*) AS n FROM personal_exercise_sets').get()!.n, 1);
assert.equal(db.prepare('SELECT kind FROM exercise_kind_locks WHERE id = ?').get('legacy')!.kind, 'weight_reps');
db.prepare('UPDATE personal_exercises SET name = ? WHERE id = ?').run('Device edit', 'legacy');
await migrateExerciseDefinitions(sqlStore, 'a', 'a', () => true);
assert.equal(db.prepare('SELECT name FROM personal_exercises WHERE id = ?').get('legacy')!.name, 'Device edit');
assert.equal(db.prepare("SELECT count(*) AS n FROM exercise_recovery WHERE owner_id = 'b'").get()!.n, 1);
await migrateExerciseDefinitions(sqlStore, 'b', 'b', () => true);
assert.equal(db.prepare('SELECT count(*) AS n FROM personal_exercises WHERE id = ?').get('other')!.n, 0, 'linked replica without matching database provenance stays private');
db.prepare('INSERT INTO exercise_changes VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL, ?, ?)').run('interrupted', 'a', 'Draft', '2026-01-03T00:00:00Z', 'c');
let checks = 0;
await assert.rejects(migrateExerciseDefinitions(sqlStore, 'a', 'a', () => ++checks < 4), /Account changed/);
assert.equal(db.prepare('SELECT count(*) AS n FROM personal_exercises WHERE id = ?').get('interrupted')!.n, 0);
await migrateExerciseDefinitions(sqlStore, 'a', 'a', () => true);
assert.equal(db.prepare('SELECT count(*) AS n FROM personal_exercises WHERE id = ?').get('interrupted')!.n, 1);
const { guardExerciseTransaction, processGuardedTransaction } = await import('../src/db/connector.ts');
const { createPersonalExerciseLogs } = await import('../src/db/personal-exercise-logs.ts');
const operation = (table: string, id: string, op: 'PUT' | 'PATCH' | 'DELETE', data?: Record<string, unknown>) => ({ table, id, op, opData: data, clientId: 1, transactionId: 1, toJSON() { return { table, id, op, data }; } }) as any;
db.prepare('INSERT INTO exercises VALUES (?, NULL, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL)').run('public-id', 'Shared');
db.prepare('INSERT INTO workouts VALUES (?, ?, ?)').run('mixed', 'a', 'plan');
db.prepare('INSERT INTO workout_sets VALUES (?, ?, ?, ?)').run('shared-set', 'a', 'public-id', 'mixed');
db.prepare('INSERT INTO workout_sets VALUES (?, ?, ?, ?)').run('personal-set', 'a', 'legacy', 'mixed');
const mixed = [operation('workout_sets', 'personal-set', 'PUT', { user_id: 'a', exercise_id: 'legacy', workout_id: 'mixed' }), operation('workout_sets', 'shared-set', 'PUT', { user_id: 'a', exercise_id: 'public-id', workout_id: 'mixed' }), operation('body_weights', 'weight', 'PUT', { user_id: 'a' })];
assert.deepEqual(await guardExerciseTransaction(sqlStore, 'a', mixed, () => true), [false, true, true]);
const sent: string[] = []; let completed = 0;
await processGuardedTransaction(sqlStore, 'a', mixed, () => true, async op => { sent.push(op.id); return {}; }, async () => { completed++; });
assert.deepEqual(sent, ['shared-set', 'weight']); assert.equal(completed, 1);
await assert.rejects(processGuardedTransaction(sqlStore, 'a', [operation('workout_sets', 'unknown', 'DELETE'), mixed[2]], () => true, async op => { sent.push(op.id); return {}; }, async () => { completed++; }), /unresolved/);
assert.deepEqual(sent, ['shared-set', 'weight']); assert.equal(completed, 1);
await assert.rejects(processGuardedTransaction(sqlStore, 'a', [mixed[1]], () => true, async () => ({ error: new Error('offline') }), async () => { completed++; }), /offline/);
assert.equal(completed, 1);
assert.equal(db.prepare('SELECT owner_id FROM personal_exercise_sets WHERE id = ?').get('personal-set')!.owner_id, 'a');
await assert.rejects(guardExerciseTransaction(sqlStore, 'a', [operation('workout_sets', 'unknown', 'DELETE')], () => true), /unresolved/);
await assert.rejects(guardExerciseTransaction(sqlStore, 'a', mixed, () => false), /Account changed/);
const logs = createPersonalExerciseLogs(sqlStore, () => 'a');
await logs.overrideLegacy('a', { id: 'personal-set', user_id: 'a', workout_id: 'mixed', exercise_id: 'legacy' }, true);
assert.equal((await logs.read('a')).some(row => row.id === 'personal-set'), false);
await assert.rejects(logs.read('b'), /Account changed/);
await preserveExerciseData(sqlStore, 'a', []);
db.prepare('DELETE FROM workout_sets WHERE id = ?').run('personal-set');
assert.deepEqual(await guardExerciseTransaction(sqlStore, 'a', [operation('workout_sets', 'personal-set', 'DELETE')], () => true), [false]);
assert.equal((await logs.read('a')).some(row => row.id === 'personal-set'), false);
await logs.saveSet('a', { id: 'local-set', user_id: 'a', workout_id: 'mixed', exercise_id: 'legacy' });
await logs.deleteLocal('a', 'local-set');
assert.equal(db.prepare('SELECT count(*) AS n FROM workouts WHERE id = ?').get('mixed')!.n, 1);
db.prepare('INSERT INTO workouts VALUES (?, ?, NULL)').run('ordinary', 'a');
await assert.rejects(guardExerciseTransaction(sqlStore, 'a', [operation('workouts', 'ordinary', 'PUT', { user_id: 'a' })], () => true), /unresolved/);
db.prepare('INSERT INTO workout_sync_provenance VALUES (?, ?, ?)').run('ordinary', 'a', 'shared_or_ordinary');
assert.deepEqual(await guardExerciseTransaction(sqlStore, 'a', [operation('workouts', 'ordinary', 'PUT', { user_id: 'a' })], () => true), [true]);
await assert.rejects(guardExerciseTransaction(sqlStore, 'a', [operation('workouts', 'ordinary', 'PUT', { user_id: 'b' })], () => true), /ownership/);
db.close();
console.log('Exercise preservation and migration assertions passed');
