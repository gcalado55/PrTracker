// node scripts/test-exercises.mts
// The exercise rules, and the real actions and queries on an in-memory SQLite database.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

// The app imports without file extensions and with "@/"; Node needs both spelled out.
const SRC = new URL('../src/', import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@/') || (/^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier))) {
      const url = specifier.startsWith('@/') ? new URL(specifier.slice(2) + '.ts', SRC) : new URL(specifier + '.ts', context.parentURL);
      if (existsSync(fileURLToPath(url))) return next(url.href, context);
    }
    return next(specifier, context);
  },
});
const m = await import('../src/features/exercises/exercise-model.ts');
const { createExerciseActions, ExerciseActionError } = await import('../src/features/exercises/exercise-actions.ts');
const q = await import('../src/features/exercises/exercise-queries.ts');
const t = await import('../src/features/exercises/set-text.ts');
const progress = await import('../src/features/exercises/progress-text.ts');
const { sessionsByMonth } = await import('../src/features/exercises/session-months.ts');
const { chartScale } = await import('../src/components/chart-scale.ts');
const units = await import('../src/lib/units.ts');
const distance = await import('../src/lib/distance.ts');
const duration = await import('../src/lib/duration.ts');
type Exercise = import('../src/features/exercises/exercise-model.ts').Exercise;
type RecordedSet = import('../src/features/exercises/exercise-model.ts').RecordedSet;
type SetValues = import('../src/features/exercises/exercise-model.ts').SetValues;

const set = (values: Partial<SetValues>): SetValues => ({ ...m.EMPTY_SET, ...values });

// --- Library (T03), on the real shared exercises -----------------------------------------------
const seed = readFileSync(new URL('../supabase/migrations/20261206130000_exercise_library.sql', import.meta.url), 'utf8');
const library: Exercise[] = [...seed.matchAll(/\('([0-9a-f-]{36})', '((?:[^']|'')+)', '(\w+)', (?:'(\w+)'|null), '(\w+)', '(\w+)'\)/g)]
  .map(([, id, name, region, muscle, equipment, kind]) => ({
    id, name: name.replace(/''/g, "'"), region, muscle: muscle ?? null, equipment, kind: kind as Exercise['kind'], isOwn: false, isArchived: false,
  }));
assert.equal(library.length, 106);
const named = (name: string) => library.find((e) => e.name === name)!;
const names = (list: Exercise[]) => list.map((e) => e.name);

const presses = m.searchExercises(library, 'PRESS');
assert.deepEqual(presses, library.filter((e) => /press/i.test(e.name)));
assert.ok(presses.length > 5);
assert.deepEqual(m.searchExercises(library, ' press ', 'legs').map((e) => e.name), ['Leg Press']);
assert.deepEqual(m.searchExercises(library, 'zzz'), []);
assert.equal(m.searchExercises(library, '').length, 106);
const groups = m.groupByRegion(library);
assert.deepEqual(groups.map((g) => g.id), ['chest', 'back', 'shoulders', 'arms', 'core', 'legs', 'full_body', 'cardio']);
assert.equal(groups.flatMap((g) => g.exercises).length, 106);
assert.deepEqual(names(groups[0].exercises), [...names(groups[0].exercises)].sort((a, b) => a.localeCompare(b)));
assert.deepEqual(names(m.recentExercises(library, [named('Plank').id, 'gone', named('Bench Press').id])), ['Plank', 'Bench Press']);
assert.equal(m.recentExercises(library, library.map((e) => e.id)).length, 5);

assert.equal(m.nameError('  '), 'Enter a name.');
assert.equal(m.nameError('x'.repeat(80)), null);
assert.ok(m.nameError('x'.repeat(81)));
assert.equal(names(m.similarExercises(library, 'chest press'))[0], 'Chest Press Machine');
assert.equal(names(m.similarExercises(library, 'chest pre'))[0], 'Chest Press Machine');
assert.equal(names(m.similarExercises(library, 'Bench Press'))[0], 'Bench Press');
assert.ok(names(m.similarExercises(library, 'Flat Bench Press')).includes('Bench Press'));
assert.deepEqual(m.similarExercises(library, 'ch'), []);
assert.deepEqual(m.similarExercises(library, 'Zercher Squat'), []);
const archived = { ...named('Plank'), id: 'mine', name: 'Belt Squat Machine', isOwn: true, isArchived: true };
assert.deepEqual(m.similarExercises([...library, archived], 'belt squat').map((e) => [e.id, e.isArchived]), [['mine', true]]);
assert.equal(m.labelOf('mid_chest'), 'Mid chest');

// --- Units and what a set may contain (T04) ----------------------------------------------------
for (const text of ['0', '20', '61.25', '135', '999.5']) {
  for (const unit of ['kg', 'lb'] as const) {
    assert.equal(units.formatLiftValue(units.toKg(units.parseLiftInput(text)!, unit), unit), text, `${text} ${unit}`);
  }
}
assert.equal(units.parseLiftInput('62,5'), 62.5);
// No more decimals than the screen shows: 0.001 would be saved and read "0 kg".
for (const bad of ['', '-5', 'abc', '1.2.3', '12345', '0.001', '61.125']) assert.equal(units.parseLiftInput(bad), null);
for (const text of ['5', '0.04', '0.025', '3.107', '42.195']) {
  for (const unit of ['km', 'mi'] as const) {
    assert.equal(distance.formatDistanceValue(distance.toMeters(distance.parseDistanceInput(text)!, unit), unit), text, `${text} ${unit}`);
  }
}
assert.equal(distance.parseDistanceInput('5,2'), 5.2);
assert.equal(distance.toMeters(1, 'mi'), 1609.344);
assert.deepEqual([distance.distanceUnitFor('kg'), distance.distanceUnitFor('lb')], ['km', 'mi']);
for (const seconds of [1, 45, 60, 90, 3600, 3900, 86400]) assert.equal(duration.parseDuration(duration.durationText(seconds)), seconds);
assert.deepEqual([45, 90, 3900].map(duration.formatDuration), ['0:45', '1:30', '1:05:00']);
assert.equal(duration.parseDuration({ hours: '', minutes: '', seconds: '' }), 'empty');
assert.equal(duration.parseDuration({ hours: '', minutes: '1.5', seconds: '' }), null);

const valid = (kind: Exercise['kind'], values: Partial<SetValues>) => Object.keys(m.setErrors(kind, set(values))).length === 0;
assert.deepEqual(m.setErrors('weight_reps', set({})), { weightKg: 'missing', reps: 'missing' });
assert.ok(valid('weight_reps', { weightKg: 1000, reps: 1000 }) && valid('weight_reps', { weightKg: 0.5, reps: 1 }));
for (const bad of [{ weightKg: 0, reps: 5 }, { weightKg: 1000.1, reps: 5 }, { weightKg: 50, reps: 0 }, { weightKg: 50, reps: 1001 }, { weightKg: 50, reps: 2.5 }, { weightKg: NaN, reps: 5 }]) {
  assert.ok(!valid('weight_reps', bad), JSON.stringify(bad));
}
assert.ok(valid('bodyweight', { reps: 8 }) && valid('bodyweight', { reps: 8, weightKg: 0 }) && valid('bodyweight', { reps: 8, weightKg: 10 }));
assert.ok(!valid('bodyweight', { weightKg: 10 }) && !valid('bodyweight', { reps: 8, weightKg: -1 }));
assert.ok(valid('time', { durationSeconds: 86400 }) && !valid('time', { durationSeconds: 86401 }) && !valid('time', { durationSeconds: 0 }) && !valid('time', {}));
assert.ok(valid('distance', { distanceM: 1_000_000 }) && valid('distance', { distanceM: 40, durationSeconds: 30 }));
assert.ok(!valid('distance', { distanceM: 0 }) && !valid('distance', { distanceM: 1_000_001 }) && !valid('distance', { durationSeconds: 30 }));
assert.deepEqual(m.onlyFieldsOf('time', set({ durationSeconds: 30, reps: 5, weightKg: 10, isWarmup: true })), set({ durationSeconds: 30, isWarmup: true }));

// --- Sessions, measures and ranges (T05) -------------------------------------------------------
let n = 0;
const at = (y: number, mo: number, d: number, h = 18, mi = 0) => new Date(y, mo - 1, d, h, mi);
const rec = (date: Date, values: Partial<SetValues>, extra: Partial<RecordedSet> = {}): RecordedSet => ({
  ...set(values), id: `s${n++}`, workoutId: `w${date.getTime()}`, workoutName: 'Push', origin: 'workout', startedAt: date, completedAt: date, position: n, ...extra,
});
const day = at(2026, 5, 4);
const example = m.toSessions([
  rec(day, { weightKg: 90, reps: 1, isWarmup: true }), rec(day, { weightKg: 60, reps: 10 }), rec(day, { weightKg: 70, reps: 5 }),
  rec(day, { weightKg: 200, reps: 1 }, { completedAt: null }),
]);
assert.equal(example.length, 1);
assert.deepEqual(example[0].sets.map((s) => [s.weightKg, s.isWarmup]), [[90, true], [60, false], [70, false]]);
assert.equal(m.progressPoints(example, 'heaviest')[0].value, 70);
assert.equal(m.progressPoints(example, 'one-rep-max')[0].value.toFixed(1), '81.7');
assert.equal(m.oneRepMax(100, 1), 100);
// The best estimate needn't come from the heaviest set.
assert.equal(m.progressPoints(m.toSessions([rec(day, { weightKg: 100, reps: 1 }), rec(day, { weightKg: 90, reps: 10 })]), 'one-rep-max')[0].value, 120);
assert.deepEqual(m.progressPoints(m.toSessions([rec(day, { weightKg: 50, reps: 5, isWarmup: true })]), 'heaviest'), []);
assert.equal(m.progressPoints(m.toSessions([rec(day, { reps: 8 }), rec(day, { reps: 12 })]), 'most-reps')[0].value, 12);
assert.equal(m.progressPoints(m.toSessions([rec(day, { durationSeconds: 60 }), rec(day, { durationSeconds: 45 })]), 'longest-time')[0].value, 60);
assert.equal(m.progressPoints(m.toSessions([rec(day, { distanceM: 40 }), rec(day, { distanceM: 5000 })]), 'longest-distance')[0].value, 5000);
assert.deepEqual(m.MEASURES, { weight_reps: ['heaviest', 'one-rep-max'], bodyweight: ['most-reps'], time: ['longest-time'], distance: ['longest-distance'] });

// Two phones each made a workout for the same day: one session. A real workout stays apart.
const joined = m.toSessions([
  rec(at(2026, 5, 4, 9), { reps: 5 }, { origin: 'exercise', workoutId: 'phone-a' }), rec(at(2026, 5, 4, 20), { reps: 6 }, { origin: 'exercise', workoutId: 'phone-b' }),
  rec(at(2026, 5, 4, 12), { reps: 7 }, { origin: null, workoutId: 'gym' }), rec(at(2026, 5, 6), { reps: 8 }, { origin: 'exercise', workoutId: 'later' }),
]);
assert.deepEqual(joined.map((s) => s.sets.map((x) => x.reps)), [[8], [7], [5, 6]]);
assert.deepEqual(m.startingValues('weight_reps', [rec(at(2026, 5, 1), { weightKg: 60, reps: 8 }), rec(at(2026, 5, 3), { weightKg: 65, reps: 8 }), rec(at(2026, 5, 3, 19), { weightKg: 20, reps: 8, isWarmup: true })]), set({ weightKg: 65, reps: 8 }));
assert.deepEqual(m.startingValues('weight_reps', []), m.EMPTY_SET);

const now = at(2026, 5, 4, 18);
const w = (id: string, startedAt: Date, origin: 'workout' | 'exercise' | null, endedAt: Date | null = null) => ({ id, startedAt, origin, endedAt });
const pick = (list: ReturnType<typeof w>[], on = now) => m.workoutFor(list, on, now)?.id ?? null;
assert.equal(pick([]), null);
assert.equal(pick([w('logged', at(2026, 5, 4, 8), 'exercise', at(2026, 5, 4, 8)), w('gym', at(2026, 5, 4, 17), null)]), 'gym');
assert.equal(pick([w('logged', at(2026, 5, 4, 8), 'exercise', at(2026, 5, 4, 8)), w('done', at(2026, 5, 4, 9), 'workout', at(2026, 5, 4, 10))]), 'logged');
assert.equal(pick([w('yesterday', at(2026, 5, 3, 17), 'workout'), w('planned', at(2026, 5, 4, 20), 'workout')]), null);
assert.equal(pick([w('open', at(2026, 5, 2), 'workout')], at(2026, 5, 2)), null, 'an unfinished workout only takes sets for today');
assert.equal(m.timeFor(at(2026, 5, 2, 3), now).getTime(), at(2026, 5, 2, 12).getTime());
assert.equal(m.timeFor(at(2026, 5, 4, 0), now), now);
assert.ok(m.isFutureDay(at(2026, 5, 5, 0), now) && !m.isFutureDay(at(2026, 5, 4, 23), now));

const days = (r: { start: Date; end: Date }) => [r.start, r.end].map((d) => [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours()].join('-'));
assert.deepEqual(days(m.rangeDays('year', now, null)), ['2025-5-4-0', '2026-5-5-0']);
assert.deepEqual(days(m.rangeDays('month', at(2026, 3, 31), null)), ['2026-2-28-0', '2026-4-1-0']);
assert.deepEqual(days(m.rangeDays('year', at(2028, 2, 29), null)), ['2027-2-28-0', '2028-3-1-0']);
assert.deepEqual(days(m.rangeDays('month', at(2026, 3, 8), null)), ['2026-2-8-0', '2026-3-9-0']); // US clocks change
assert.deepEqual(days(m.rangeDays('all', now, at(2023, 1, 9))), ['2023-1-9-0', '2026-5-5-0']);
const p = [40, 50, 50, 45].map((value, i) => ({ key: `${i}`, date: at(2026, 1 + i, 10), value }));
assert.equal(m.bestOf(p)!.key, '1');
assert.equal(m.bestOf([]), null);
assert.equal(m.changeOver(p), 5);
assert.equal(m.changeOver(p.slice(0, 1)), null);
assert.deepEqual(m.pointsWithin(p, m.rangeDays('month', at(2026, 3, 10), null)).map((x) => x.key), ['1', '2']);
assert.deepEqual(m.pointsWithin(p, m.rangeDays('month', now, null)).map((x) => x.key), ['3']);

// --- Actions and queries on SQLite (T06, T07) ---------------------------------------------------
const ME = 'me';
const sql = new DatabaseSync(':memory:');
sql.exec(`
  CREATE TABLE exercises (id TEXT PRIMARY KEY, owner_id TEXT, name TEXT, body_region TEXT, muscle TEXT, equipment TEXT, kind TEXT, archived_at TEXT);
  CREATE TABLE plans (id TEXT PRIMARY KEY, owner_id TEXT, name TEXT);
  CREATE TABLE workouts (id TEXT PRIMARY KEY, user_id TEXT, plan_id TEXT, name TEXT, started_at TEXT, ended_at TEXT, origin TEXT);
  CREATE TABLE workout_sets (id TEXT PRIMARY KEY, workout_id TEXT, user_id TEXT, exercise_id TEXT, position INTEGER, reps INTEGER, weight_kg REAL,
    duration_seconds INTEGER, distance_m REAL, is_warmup INTEGER, completed_at TEXT, created_at TEXT);`);
const all = <T,>(text: string, ...params: (string | number | null)[]) => sql.prepare(text).all(...params) as T[];
const count = (table: string) => all<{ c: number }>(`SELECT COUNT(*) AS c FROM ${table}`)[0].c;
/** Set to a word: the next statement containing it fails, as a full disk or a locked file would. */
let failOn: string | null = null;
const tx = {
  execute: async (text: string, params: (string | number | null)[] = []) => {
    if (failOn && text.includes(failOn)) throw new Error('forced failure');
    return sql.prepare(text).run(...params);
  },
  getAll: async <T,>(text: string, params: (string | number | null)[] = []) => all<T>(text, ...params),
  getOptional: async <T,>(text: string, params: (string | number | null)[] = []) => all<T>(text, ...params)[0] ?? null,
};
const database = {
  async writeTransaction<T>(run: (t: typeof tx) => Promise<T>): Promise<T> {
    sql.exec('BEGIN');
    try { const result = await run(tx); sql.exec('COMMIT'); return result; }
    catch (error) { sql.exec('ROLLBACK'); throw error; }
  },
};
let clock = at(2026, 5, 4, 18);
let ids = 0;
const actions = createExerciseActions({ database, userId: ME, newId: () => `id${ids++}`, clock: () => clock });
const refused = (run: Promise<unknown>) => assert.rejects(run, ExerciseActionError);

for (const [id, owner, name, kind] of [['press', null, 'Chest Press Machine', 'weight_reps'], ['pullup', null, 'Pull-up', 'bodyweight'], ['theirs', 'coach', 'Coach Lift', 'weight_reps']]) {
  sql.prepare('INSERT INTO exercises VALUES (?, ?, ?, ?, NULL, ?, ?, NULL)').run(id, owner, name, 'chest', 'machine', kind);
}
const input = { name: '  Belt Squat ', region: 'legs', muscle: 'quads', equipment: 'machine', kind: 'weight_reps' } as const;
const mine = await actions.createExercise(input);
const readExercises = () => all<import('../src/features/exercises/exercise-queries.ts').ExerciseRow>(q.EXERCISES_SQL, ME).map(q.toExercise);
assert.deepEqual(readExercises().map((e) => [e.name, e.isOwn]), [['Belt Squat', true], ['Chest Press Machine', false], ['Pull-up', false]]);
await refused(actions.createExercise({ ...input, name: ' ' }));
await refused(actions.createExercise({ ...input, muscle: 'biceps' }));
for (const id of ['press', 'theirs', 'none']) {
  await refused(actions.updateExercise(id, input));
  await refused(actions.archiveExercise(id));
}
await actions.updateExercise(mine, { ...input, kind: 'time' }); // no sets yet
await actions.updateExercise(mine, { ...input, name: 'Belt squat' });
await actions.archiveExercise(mine);
assert.equal(readExercises().find((e) => e.id === mine)!.isArchived, true);
await actions.restoreExercise(mine);
assert.equal(readExercises().find((e) => e.id === mine)!.isArchived, false);

const history = (id = 'press') => m.toSessions(all<import('../src/features/exercises/exercise-queries.ts').HistoryRow>(q.HISTORY_SQL, ME, id).map(q.toRecordedSet));
const first = await actions.addSet('press', clock, set({ weightKg: 60, reps: 10, durationSeconds: 99 }));
assert.deepEqual(history().map((s) => [s.name, s.sets.map((x) => [x.weightKg, x.reps, x.durationSeconds])]), [['Logged exercises', [[60, 10, null]]]]);
clock = at(2026, 5, 4, 18, 30);
const second = await actions.addSet('press', clock, set({ weightKg: 65, reps: 8 }));
const squat = await actions.addSet(mine, clock, set({ weightKg: 100, reps: 5 }));
assert.equal(count('workouts'), 1, 'one workout collects the day');
assert.deepEqual(all<{ position: number }>('SELECT position FROM workout_sets ORDER BY position').map((r) => r.position), [0, 1, 2]);
assert.equal(all<{ ended_at: string }>('SELECT ended_at FROM workouts')[0].ended_at, clock.toISOString());
await refused(actions.updateExercise(mine, { ...input, kind: 'time' }));
await actions.updateExercise(mine, { ...input, name: 'Belt Squat' });

const past = at(2026, 4, 1);
await actions.addSet('press', past, set({ weightKg: 50, reps: 10 }));
assert.deepEqual(history().map((s) => m.progressPoints([s], 'heaviest')[0].value), [65, 50]);
assert.equal(history()[1].date.getTime(), at(2026, 4, 1, 12).getTime());
await refused(actions.addSet('press', at(2026, 5, 5), set({ weightKg: 50, reps: 10 })));
await refused(actions.addSet('press', clock, set({ weightKg: 50 })));
await refused(actions.addSet('theirs', clock, set({ weightKg: 50, reps: 5 })));

// Plans don't matter: two plans, a deleted plan and none share one history. Someone else's sets never show.
sql.exec("INSERT INTO plans VALUES ('p1', 'me', 'Plan 1'), ('p2', 'me', 'Plan 2')");
[['a', 'p1', ME], ['b', 'p2', ME], ['c', null, ME], ['d', null, 'client']].forEach(([id, plan, user], i) => {
  // Server timestamps have microseconds.
  const when = at(2026, 2, 2 + i).toISOString().replace('Z', '000Z');
  sql.prepare('INSERT INTO workouts VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, user, plan, `Workout ${id}`, when, when, null);
  sql.prepare("INSERT INTO workout_sets VALUES (?, ?, ?, 'press', 0, 5, ?, NULL, NULL, 0, ?, NULL)").run(`set-${id}`, id, user, 40 + i, when);
});
sql.exec("INSERT INTO workout_sets VALUES ('todo', 'a', 'me', 'press', 1, 5, 999, NULL, NULL, 0, NULL, NULL)");
assert.deepEqual(history().map((s) => s.name), ['Logged exercises', 'Logged exercises', 'Workout c', 'Workout b', 'Workout a']);
assert.equal(m.progressPoints(history(), 'heaviest').length, 5);
assert.deepEqual(all<{ exercise_id: string }>(q.RECENT_SQL, ME).map((r) => r.exercise_id).sort(), [mine, 'press'].sort());
clock = at(2026, 5, 4, 19);
const pull = await actions.addSet('pullup', clock, set({ reps: 8, weightKg: 0 }));
assert.equal(all<{ exercise_id: string }>(q.RECENT_SQL, ME)[0].exercise_id, 'pullup');
// Recent follows when a set was recorded, not the day it is for (AC-7).
clock = at(2026, 5, 4, 19, 5);
const backdated = await actions.addSet('press', at(2026, 4, 1), set({ weightKg: 50, reps: 5 }));
assert.equal(all<{ exercise_id: string }>(q.RECENT_SQL, ME)[0].exercise_id, 'press');
await actions.deleteSet(backdated);
assert.equal(all<{ exercise_id: string }>(q.RECENT_SQL, ME)[0].exercise_id, 'pullup');

// A workout under way takes today's sets, and stays when they are deleted.
sql.prepare('INSERT INTO workouts VALUES (?, ?, NULL, ?, ?, NULL, ?)').run('live', ME, 'Leg day', at(2026, 5, 4, 18, 50).toISOString(), 'workout');
const live = await actions.addSet('press', clock, set({ weightKg: 70, reps: 3 }));
assert.equal(all<{ workout_id: string }>('SELECT workout_id FROM workout_sets WHERE id = ?', live)[0].workout_id, 'live');
assert.equal(all<{ ended_at: null }>("SELECT ended_at FROM workouts WHERE id = 'live'")[0].ended_at, null);
await actions.deleteSet(live);
assert.equal(all("SELECT id FROM workouts WHERE id = 'live'").length, 1);

await actions.updateSet(first, set({ weightKg: 62.5, reps: 9, isWarmup: true }));
assert.deepEqual(history()[0].sets.map((s) => [s.weightKg, s.reps, s.isWarmup]), [[62.5, 9, true], [65, 8, false]]);
await refused(actions.updateSet(first, set({ weightKg: 0, reps: 9 })));
await refused(actions.updateSet('set-d', set({ weightKg: 1, reps: 1 })));
await refused(actions.deleteSet('set-d'));

// A failure part-way leaves nothing behind.
const before = JSON.stringify([all('SELECT * FROM workouts'), all('SELECT * FROM workout_sets')]);
const same = () => assert.equal(JSON.stringify([all('SELECT * FROM workouts'), all('SELECT * FROM workout_sets')]), before);
failOn = 'INSERT INTO workout_sets';
await assert.rejects(actions.addSet('press', at(2026, 3, 1), set({ weightKg: 50, reps: 5 })), /forced/);
same();
failOn = 'DELETE FROM workouts';
const lone = all<{ id: string }>("SELECT ws.id FROM workout_sets ws JOIN workouts w ON w.id = ws.workout_id WHERE w.origin = 'exercise' AND ws.weight_kg = 50")[0].id;
await assert.rejects(actions.deleteSet(lone), /forced/);
same();
failOn = null;

// The day's workout goes with its last set, not before.
const logged = () => all("SELECT id FROM workouts WHERE origin = 'exercise'").length;
assert.equal(logged(), 2);
await actions.deleteSet(lone);
assert.equal(logged(), 1);
for (const id of [first, second, squat]) await actions.deleteSet(id);
assert.equal(logged(), 1);
await actions.deleteSet(pull);
assert.equal(logged(), 0);

// --- Sets as text (T13, T14) -------------------------------------------------------------------
{
  const none = m.EMPTY_SET;
  const blank = t.toText(none, 'kg');
  const time = (hours: string, minutes: string, seconds: string) => ({ hours, minutes, seconds });
  assert.deepEqual(t.fromText('weight_reps', { ...blank, weightKg: '62,5', reps: '8' }, true, 'kg', none), set({ weightKg: 62.5, reps: 8, isWarmup: true }));
  assert.equal(t.fromText('weight_reps', { ...blank, weightKg: '135', reps: '5' }, false, 'lb', none).weightKg, 61.235);
  // A value nobody touched stays exact in every unit; a new one is read.
  for (const kg of [60, 61.235, 102.5, 7.77]) {
    const base = set({ weightKg: kg, reps: 5 });
    assert.deepEqual(t.fromText('weight_reps', { ...t.toText(base, 'lb'), reps: '6' }, false, 'lb', base), set({ weightKg: kg, reps: 6 }));
  }
  const run = set({ distanceM: 5000, durationSeconds: 1500 });
  assert.deepEqual(t.fromText('distance', t.toText(run, 'lb'), false, 'lb', run), run);
  assert.deepEqual(t.fromText('time', { ...blank, durationSeconds: time('', '1', '30') }, false, 'kg', none), set({ durationSeconds: 90 }));
  // Clearing a field is noticed, even when it started with a value.
  const errorsOf = (kind: Parameters<typeof t.fromText>[0], text: object, base = none) => m.setErrors(kind, t.fromText(kind, { ...t.toText(base, 'kg'), ...text }, false, 'kg', base));
  assert.deepEqual(errorsOf('weight_reps', {}), { weightKg: 'missing', reps: 'missing' });
  assert.deepEqual(errorsOf('weight_reps', { weightKg: '' }, set({ weightKg: 60, reps: 5 })), { weightKg: 'missing' });
  assert.deepEqual(errorsOf('weight_reps', { weightKg: '6o', reps: '2.5' }), { weightKg: 'range', reps: 'range' });
  assert.deepEqual(errorsOf('weight_reps', { weightKg: '0', reps: '0' }), { weightKg: 'range', reps: 'range' });
  assert.deepEqual(errorsOf('bodyweight', { reps: '8', weightKg: '0' }), {});
  assert.deepEqual(errorsOf('bodyweight', { reps: '8' }), {});
  assert.deepEqual(errorsOf('distance', { distanceM: '5' }), {});
  assert.deepEqual(errorsOf('distance', { distanceM: '5', durationSeconds: time('', 'x', '') }), { durationSeconds: 'range' });
  assert.deepEqual(errorsOf('time', { durationSeconds: time('0', '0', '0') }), { durationSeconds: 'range' });

  assert.equal(t.setLabel('weight_reps', set({ weightKg: 60, reps: 10 }), 'kg'), '60 kg × 10');
  assert.equal(t.setLabel('weight_reps', set({ weightKg: 60, reps: 10 }), 'lb'), '132.28 lb × 10');
  assert.equal(t.setLabel('bodyweight', set({ reps: 1, weightKg: 0 }), 'kg'), '1 rep');
  assert.equal(t.setLabel('bodyweight', set({ reps: 8, weightKg: 5 }), 'kg'), '8 reps + 5 kg');
  assert.equal(t.setLabel('time', set({ durationSeconds: 90 }), 'kg'), '1:30');
  assert.equal(t.setLabel('distance', run, 'kg'), '5 km · 25:00');
  assert.equal(t.setLabel('weight_reps', none, 'kg'), 'No values');
}

// --- Chart scale and progress as text (T16, T17) -------------------------------------------------
{
  // Body weight keeps the grid it had before the chart was shared.
  const old = (values: number[]) => {
    const [min, max] = [Math.min(...values), Math.max(...values)];
    const pad = Math.max((max - min) * 0.15, 0.5);
    const [lo, hi] = [min - pad, max + pad];
    const steps = [0.5, 1, 2, 5, 10, 20, 50];
    const step = steps.find((s) => (hi - lo) / s <= 4) ?? 50;
    const ticks: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(Math.round(v * 10) / 10);
    return { lo, hi, ticks };
  };
  for (let min = 20; min < 400; min += 7.3) for (const range of [0, 0.1, 0.7, 1.4, 3.3, 9, 24, 61, 130]) {
    assert.deepEqual(chartScale([min, min + range]), old([min, min + range]));
  }
  // Every measure, from tiny to the most the database allows: 1 to 5 grid lines, never below zero, no repeated label.
  const sizes = { heaviest: [0.5, 60, 2204], 'one-rep-max': [61.7, 3000], 'most-reps': [1, 12, 1000], 'longest-time': [5, 90, 5400, 86400], 'longest-distance': [0.025, 5, 621, 1000] } as const;
  for (const [measure, list] of Object.entries(sizes) as [keyof typeof sizes, readonly number[]][]) {
    for (const top of list) for (const low of [top, top * 0.9, top * 0.3]) {
      const { lo, ticks } = chartScale([low, top], progress.chartScaleFor(measure, [low, top]));
      const labels = ticks.map((v) => progress.tickText(measure, v));
      assert.ok(lo >= 0 && ticks.length >= 1 && ticks.length <= 5, `${measure} ${low}-${top}: ${labels}`);
      assert.equal(new Set(labels).size, labels.length);
    }
  }

  assert.equal(progress.measureText('one-rep-max', m.oneRepMax(70, 5), 'kg'), '81.7 kg');
  assert.equal(progress.measureText('most-reps', 1, 'kg'), '1 rep');
  assert.equal(progress.measureText('longest-time', 90, 'kg'), '1:30');
  assert.equal(progress.changeText('heaviest', 60, 70, 'kg'), '+10 kg');
  assert.equal(progress.changeText('heaviest', 60, 70, 'lb'), '+22.04 lb');
  assert.equal(progress.changeText('heaviest', 70, 70, 'kg'), '±0 kg');
  assert.equal(progress.changeText('most-reps', 12, 11, 'kg'), '−1 rep');
  assert.equal(progress.changeText('longest-time', 90, 60, 'kg'), '−0:30');
  assert.equal(progress.changeText('longest-distance', 5000, 5400, 'kg'), '+0.4 km');
  const day = (date: Date) => String(date.getDate());
  const point = (d: number, value: number) => ({ key: String(d), date: at(2026, 5, d), value });
  assert.equal(progress.chartSummary('heaviest', 'year', [point(1, 60), point(2, 80), point(3, 70)], 'kg', day),
    'Heaviest set, 3 sessions in the last year. From 60 kg on 1 to 70 kg on 3. Highest 80 kg on 2.');
  assert.equal(progress.chartSummary('most-reps', 'month', [point(1, 9)], 'kg', day), 'Most reps, 1 session in the last month. 9 reps on 1.');
}

// --- History by month ----------------------------------------------------------------------------
{
  let n = 0;
  const session = (y: number, mo: number, d: number, ...weights: [number, boolean?][]) => {
    const date = at(y, mo, d);
    const id = `s${n++}`;
    return {
      key: id, date, name: 'Workout',
      sets: weights.map(([weightKg, isWarmup = false], position) => ({
        ...m.EMPTY_SET, id: `${id}-${position}`, workoutId: id, workoutName: 'Workout', origin: null, startedAt: date, completedAt: date, position, weightKg, reps: 5, isWarmup,
      })),
    };
  };
  // Newest first. Nothing in November; the 2 December session is only a warm-up.
  const months = sessionsByMonth([
    session(2027, 1, 1, [82.5]),
    session(2026, 12, 31, [40, true], [80], [85]),
    session(2026, 12, 2, [50, true]),
    session(2026, 12, 1, [90]),
    session(2026, 10, 20, [77.5]),
    session(2025, 10, 1, [20, true]),
  ], 'heaviest');
  assert.deepEqual(months.map((x) => x.key), ['2027-01', '2026-12', '2026-10', '2025-10']);
  assert.deepEqual(months.map((x) => x.best), [82.5, 90, 77.5, null]);
  assert.deepEqual(months.map((x) => x.previous?.best ?? null), [90, 77.5, null, null]);
  assert.equal(months[1].previous?.start.getMonth(), 9);
  assert.deepEqual(months.flatMap((x) => x.entries.map((e) => e.value)), [82.5, 85, null, 90, 77.5, null]);
  // Compared with the closest earlier session that has a working set, across months and years.
  assert.deepEqual(months.flatMap((x) => x.entries.map((e) => e.previous)), [85, 90, null, 77.5, null, null]);
  assert.deepEqual(sessionsByMonth([], 'heaviest'), []);
  assert.equal(progress.changeNumber('heaviest', 90, 85, 'kg'), '−5');
  assert.equal(progress.changeNumber('longest-time', 60, 60, 'kg'), '±0:00');
}

console.log('Exercise assertions passed');
