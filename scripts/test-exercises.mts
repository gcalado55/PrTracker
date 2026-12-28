import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { filterExercises, mergeExercises, validateExercise } from '../src/features/exercises/exercise-model.ts';
import type { Exercise } from '../src/features/exercises/exercise-model.ts';

registerHooks({ resolve(specifier, context, next) {
  if (specifier === './exercise-model') return next('./exercise-model.ts', context);
  if (specifier === './catalog.generated') return next('./catalog.generated.ts', context);
  return next(specifier, context);
} });
const { createExerciseRepository } = await import('../src/features/exercises/exercise-repository.ts');
const { watchExercises, findExercise } = await import('../src/features/exercises/use-exercises.ts');
const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE exercises (id TEXT PRIMARY KEY, owner_id TEXT, name TEXT);
CREATE TABLE personal_exercises (id TEXT PRIMARY KEY, name TEXT, body_region TEXT, muscle TEXT, equipment TEXT, kind TEXT, archived_at TEXT);
CREATE TABLE exercise_kind_locks (id TEXT PRIMARY KEY, kind TEXT, unresolved INTEGER);
CREATE TABLE personal_exercise_sets (id TEXT PRIMARY KEY, exercise_id TEXT);
CREATE TABLE workout_sets (id TEXT PRIMARY KEY, exercise_id TEXT);`);
let failWrite = false;
const store = { async writeTransaction<T>(work: (tx: any) => Promise<T>) {
  db.exec('BEGIN');
  try {
    const result = await work({
      async getOptional(sql: string, args: any[] = []) { return db.prepare(sql).get(...args) ?? null; },
      async execute(sql: string, args: any[] = []) { if (failWrite) throw new Error('disk full'); return db.prepare(sql).run(...args); },
    });
    db.exec('COMMIT'); return result;
  } catch (error) { db.exec('ROLLBACK'); throw error; }
} };
let sequence = 0, commits = 0;
const repo = createExerciseRepository({ store, newId: () => `id-${++sequence}`, now: () => new Date('2026-01-01T00:00:00Z'), onCommit: () => { commits++; } });
const draft = { name: '  Curl  ', body_region: 'arms', muscle: 'biceps', equipment: 'band', kind: 'weight_reps' };
assert.equal(validateExercise(draft).name, 'Curl');
assert.throws(() => validateExercise({ ...draft, name: '😀'.repeat(81) }));
assert.throws(() => validateExercise({ ...draft, body_region: 'chest' }));
assert.throws(() => validateExercise({ ...draft, equipment: 'invalid' }));
const one = await repo.save(null, 'create', draft);
const two = await repo.save('other-account', 'create', draft);
assert.notEqual(one.id, two.id);
assert.equal(one.name, 'Curl');
await repo.save(null, 'edit', { ...draft, name: 'Edited' }, one.id);
assert.equal(db.prepare('SELECT name FROM personal_exercises WHERE id = ?').get(two.id)!.name, 'Curl');
const archived = await repo.save(null, 'archive', undefined, one.id);
assert.equal(archived.archived_at, '2026-01-01T00:00:00.000Z');
assert.equal((await repo.save(null, 'restore', undefined, one.id)).id, one.id);
assert.equal(db.prepare('SELECT archived_at FROM personal_exercises WHERE id = ?').get(one.id)!.archived_at, null);
failWrite = true;
await assert.rejects(repo.save(null, 'edit', { ...draft, name: 'Draft retained' }, one.id), /disk full/);
assert.equal(draft.name, '  Curl  ');
assert.equal(db.prepare('SELECT name FROM personal_exercises WHERE id = ?').get(one.id)!.name, 'Edited');
assert.equal(commits, 5);
failWrite = false;
db.prepare('INSERT INTO workout_sets VALUES (?, ?)').run('set', one.id);
await assert.rejects(repo.save(null, 'edit', { ...draft, kind: 'time' }, one.id), /cannot change/);
await repo.save(null, 'edit', { ...draft, name: 'Still editable' }, one.id);
db.prepare('INSERT INTO exercises VALUES (?, NULL, ?)').run('shared', 'Shared');
await assert.rejects(repo.save(null, 'edit', draft, 'shared'), /not a personal/);
await assert.rejects(repo.save(null, 'archive', undefined, 'missing'), /not a personal/);
const shared: Exercise = { id: 'shared', owner_id: null, name: 'Shared', body_region: null, muscle: null, equipment: null, kind: null, archived_at: null };
const foreign = { ...shared, id: 'foreign', owner_id: 'foreign' };
const personal = { ...one, name: 'Curl', origin: 'personal' as const };
const merged = mergeExercises([shared], [foreign], [personal, { ...personal, id: 'shared', name: 'Collision' }], null);
assert.equal(merged.length, 2);
assert.equal(merged.find(row => row.id === 'shared')!.name, 'Shared');
assert.deepEqual(filterExercises(merged, { search: 'ur', muscle: 'biceps', equipment: 'band', archived: false }).map(row => row.id), [one.id]);
assert.equal(findExercise(merged, null, one.id)?.origin, 'personal');
let handler: any, signal: AbortSignal | undefined;
const reports: any[] = [];
const stop = watchExercises({ watch(sql: string, params: string[], h: any, options: { signal: AbortSignal }) {
  assert.match(sql, /FROM exercises WHERE owner_id IS NULL/); assert.match(sql, /FROM personal_exercises/); assert.deepEqual(params, []);
  handler = h; signal = options.signal;
} }, null, value => reports.push(value));
handler.onResult({ rows: { _array: [{ ...personal, source: 'personal' }] } });
assert.ok(reports.at(-1).rows.some((row: Exercise) => row.id === one.id && row.origin === 'personal'));
handler.onError(new Error('read failed'));
assert.equal(reports.at(-1).error.message, 'read failed');
stop(); assert.equal(signal!.aborted, true);
db.close();
console.log('Device exercise library assertions passed');
