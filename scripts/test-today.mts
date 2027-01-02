import assert from 'node:assert/strict';
import { activityDays, activityStatus, activityWeeks, addDays, dayKey, distinctTodayWorkouts, futureItems, itemsOn, planPreviews, sessionPreviews, templatesOn, watchCalendarClock, weekDays } from '../src/features/today/today-model.ts';
import type { Entry, Preview } from '../src/features/today/today-model.ts';

const sunday = new Date(2026, 2, 8, 12);
assert.deepEqual(weekDays(sunday).map(dayKey), ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08']);
assert.equal(dayKey(weekDays(addDays(sunday, 1))[0]), '2026-03-09');
assert.equal(dayKey(addDays(new Date(2026, 2, 8), 1)), '2026-03-09');
assert.equal(dayKey(addDays(new Date(2026, 10, 1), 1)), '2026-11-02');
if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'America/New_York') {
  assert.equal(addDays(new Date(2026, 2, 8), 1).getTime() - new Date(2026, 2, 8).getTime(), 23 * 60 * 60 * 1000);
  assert.equal(addDays(new Date(2026, 10, 1), 1).getTime() - new Date(2026, 10, 1).getTime(), 25 * 60 * 60 * 1000);
}
const items = [{ id: 'a', name: 'Same', date: sunday }, { id: 'b', name: 'Same', date: sunday }, { id: 'c', name: 'Other', date: addDays(sunday, 1) }];
assert.deepEqual(itemsOn(items, sunday).map(item => item.id), ['a', 'b']);
assert.deepEqual(templatesOn([{ id: 'a', name: 'Same', weekdays: 64 }, { id: 'b', name: 'Same', weekdays: 0 }], sunday).map(plan => plan.id), ['a']);
const plans = planPreviews([{ id: 'p2', name: 'Same', weekdays: 0 }, { id: 'p1', name: 'Same', weekdays: 1 }], [
  { id: 'b', planId: 'p1', position: 1, name: null, targetSets: null }, { id: 'a', planId: 'p1', position: 0, name: 'Squat', targetSets: 3 },
]);
assert.deepEqual(plans.map(p => p.id), ['p2', 'p1']);
const entries: Entry[] = [{ kind: 'empty', planId: null }, ...plans.map(p => ({ kind: 'plan' as const, planId: p.id }))];
assert.deepEqual(entries.map(e => e.planId), [null, 'p2', 'p1']);
assert.deepEqual(plans[1].exercises.map(e => [e.name, e.sets]), [['Squat', 3], [null, null]]);
assert.equal(plans[0].durationMinutes, null);
const supplied: Preview = { id: 'supplied', source: 'session', planId: null, name: 'Workout', date: nowDate(), exercises: [{ id: 'x', name: 'Row', sets: 4, countKind: 'target' }], durationMinutes: 45 };
assert.equal(supplied.durationMinutes, 45);
function nowDate() { return new Date(2026, 2, 8, 13); }
const now = new Date(2026, 2, 8, 12);
const workouts = [{ id: 'w1', name: 'Old', planId: 'p1', startedAt: addDays(now, -1), endedAt: now }, { id: 'w2', name: 'Old', planId: null, startedAt: addDays(now, -1), endedAt: null }];
const sets = [{ id: 's1', workoutId: 'w2', exerciseId: 'e', name: 'Historical', position: 0, completedAt: now }];
assert.equal(sessionPreviews(workouts, sets)[1].exercises[0].name, 'Historical');
const activity = activityDays(now, workouts, sets);
assert.equal(activity.length, 84);
const saturday = activity.find(day => dayKey(day.date) === dayKey(addDays(now, -1)))!;
assert.deepEqual([saturday.completed, saturday.partial], [1, 1]);
const aligned = activityWeeks(activity);
assert.equal(aligned.length, 12);
assert.ok(aligned.every(week => week.length === 7 && week.every((day, index) => day?.date.getDay() === (index + 1) % 7)));
assert.equal(aligned.flat().filter(Boolean).length, 84);
assert.equal(activity.filter(day => day.future).length, 0);
assert.equal(activityDays(new Date(2026, 2, 2, 12), [], []).filter(day => day.future).length, 6);
const saturdayRange = activityDays(new Date(2026, 2, 7, 12), [], []);
assert.equal(activityWeeks(saturdayRange).length, 12);
assert.equal(activityWeeks(saturdayRange)[0][0]?.date.getDay(), 1);
assert.equal(activityWeeks(saturdayRange).at(-1)?.at(-1)?.date.getDay(), 0);
const scheduled = activityDays(now, workouts, sets, [{ id: 'p', name: 'Weekend', weekdays: 64 | 32 }]);
assert.equal(activityStatus(scheduled.find(day => dayKey(day.date) === dayKey(addDays(now, -1)))!), 'done');
assert.equal(activityStatus(scheduled.find(day => dayKey(day.date) === dayKey(addDays(now, -8)))!), 'missed');
assert.equal(activityStatus(scheduled.find(day => dayKey(day.date) === dayKey(addDays(now, -2)))!), 'none');
assert.equal(activityStatus(scheduled.find(day => dayKey(day.date) === dayKey(now))!), 'none');
assert.ok(scheduled.filter(day => day.future).every(day => !day.missed));
assert.equal(activityStatus({ date: now, completed: 0, partial: 1, missed: false, future: false }), 'partial');
assert.deepEqual(activityWeeks([]), []);
const later = new Date(2026, 2, 8, 13);
assert.deepEqual(futureItems([{ id: 'late', name: '', date: addDays(now, 9) }, { id: 'first', name: '', date: later }, { id: 'tie', name: '', date: later }], now).map(i => i.id), ['first', 'tie', 'late']);
let clockNow = new Date(2026, 2, 8, 23, 59);
let sequence = 0;
const timers = new Map<number, { callback: () => void; delay: number }>();
let foreground = () => {};
let removed = false;
const updates: string[] = [];
const stop = watchCalendarClock({
  now: () => clockNow,
  timeout: (callback, delay) => { const id = ++sequence; timers.set(id, { callback, delay }); return id; },
  clearTimeout: handle => { timers.delete(handle as number); },
  interval: (callback, delay) => { const id = ++sequence; timers.set(id, { callback, delay }); return id; },
  clearInterval: handle => { timers.delete(handle as number); },
  onForeground: callback => { foreground = callback; return () => { removed = true; }; },
}, value => updates.push(dayKey(value)));
assert.equal([...timers.values()][0].delay, 60_000);
clockNow = new Date(2026, 2, 9, 0, 0);
const midnightTimer = timers.get(1)!; timers.delete(1); midnightTimer.callback();
assert.deepEqual(updates, ['2026-03-08', '2026-03-09']);
clockNow = new Date(2026, 2, 10, 12);
foreground();
assert.equal(updates.at(-1), '2026-03-10');
stop();
assert.equal(timers.size, 0);
assert.equal(removed, true);
foreground();
assert.equal(updates.length, 3);
console.log('Today calendar assertions passed');

// Execute the remaining legacy session reference join against archived, shared and foreign rows.
const { readFileSync } = await import('node:fs');
const { DatabaseSync } = await import('node:sqlite');
const source = readFileSync(new URL('../src/features/today/use-today.ts', import.meta.url), 'utf8');
const setSql = source.match(/useLocalRead<SetRow>\('sets', `([\s\S]*?)`, \[owner, from\], owner\)/)?.[1];
assert.ok(setSql);
const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE plans (id TEXT, owner_id TEXT);
CREATE TABLE plan_exercises (id TEXT, owner_id TEXT, plan_id TEXT, exercise_id TEXT, position INTEGER, target_sets INTEGER);
CREATE TABLE exercises (id TEXT, owner_id TEXT, name TEXT);
CREATE TABLE personal_exercises (id TEXT, name TEXT, archived_at TEXT);
CREATE TABLE workouts (id TEXT, user_id TEXT, started_at TEXT);
CREATE TABLE workout_sets (id TEXT, user_id TEXT, workout_id TEXT, exercise_id TEXT, position INTEGER, completed_at TEXT);`);
db.exec(`INSERT INTO plans VALUES ('p','a');
INSERT INTO personal_exercises VALUES ('personal','Archived local','2026-01-01');
INSERT INTO exercises VALUES ('shared',NULL,'Shared'), ('foreign','b','Private');
INSERT INTO plan_exercises VALUES ('p1','a','p','personal',1,3), ('p2','a','p','shared',2,3), ('p3','a','p','foreign',3,3);
INSERT INTO workouts VALUES ('w','a','2026-01-01T00:00:00Z');
INSERT INTO workout_sets VALUES ('s1','a','w','personal',1,NULL), ('s2','a','w','shared',2,NULL), ('s3','a','w','foreign',3,NULL);`);
const setRows = db.prepare(setSql).all('a', '2025-01-01T00:00:00Z');
assert.deepEqual(setRows.map(row => row.name), ['Archived local', 'Shared', null]);
assert.equal(db.prepare('SELECT exercise_id FROM workout_sets WHERE id = ?').get('s1')!.exercise_id, 'personal');
assert.equal(db.prepare('SELECT exercise_id FROM plan_exercises WHERE id = ?').get('p1')!.exercise_id, 'personal');
db.close();
console.log('Today exercise reference assertions passed');
const { effectiveTodayRows } = await import('../src/features/today/today-model.ts');
const actualSlot=(id:string,completedAt:string|null,reps:number|null,weightKg:number|null,legacy:any=null)=>({id,position:0,reps,weightKg,completedAt,legacy});
const todayNow=new Date(2026,2,8,12), todayStamp=new Date(2026,2,8,10).toISOString();
const item=(id:string,slots:any[])=>({id,exerciseId:'lift',origin:'shared',name:'Lift',kind:'weight_reps',unavailable:false,position:0,setCount:1,minReps:5,maxReps:8,targetKg:null,sourceItemId:null,slots});
const scopedRead:any={scope:'guest',templates:[{id:'p',name:'Plan',revision:1,weekdays:64,items:[item('planned',[])]}],sessions:[
 {id:'complete',name:'Done',state:'completed',startedAt:todayStamp,endedAt:todayStamp,sourceTemplateId:null,items:[item('one',[actualSlot('a',todayStamp,8,20)])]},
 {id:'partial',name:'Partial',state:'active',startedAt:todayStamp,endedAt:null,sourceTemplateId:null,items:[item('two',[actualSlot('b',todayStamp,6,20)])]},
 {id:'empty',name:'Empty',state:'active',startedAt:todayStamp,endedAt:null,sourceTemplateId:null,items:[item('three',[actualSlot('c',null,null,null)])]},
 {id:'discarded',name:'Discarded',state:'discarded',startedAt:todayStamp,endedAt:todayStamp,sourceTemplateId:null,items:[item('four',[actualSlot('d',todayStamp,8,20)])]},
]};
const adapted=effectiveTodayRows(scopedRead);
assert.deepEqual(adapted.workouts.map(row=>row.id),['complete','partial','empty']);
assert.deepEqual(adapted.sets.map(row=>row.id),['a','b']);
assert.equal(activityStatus(activityDays(todayNow,adapted.workouts,adapted.sets,adapted.plans).find(row=>dayKey(row.date)===dayKey(todayNow))!),'done');
assert.equal(activityStatus(activityDays(todayNow,adapted.workouts.filter(row=>row.id==='partial'),adapted.sets).find(row=>dayKey(row.date)===dayKey(todayNow))!),'partial');
assert.equal(sessionPreviews(adapted.workouts,adapted.sets).find(row=>row.id==='empty')!.exercises.length,0);
console.log('Effective Today activity assertions passed');
const { registerHooks }=await import('node:module');
registerHooks({resolve(specifier,context,next){if(specifier==='../workouts/progression')return next('../workouts/progression.ts',context);if(specifier==='./workout-model')return next('./workout-model.ts',context);return next(specifier,context);}});
const { progressBounds, exerciseActuals }=await import('../src/features/exercises/exercise-progress.ts');
const leap=new Date(2024,2,31,12), bounds=progressBounds(leap,'month');
assert.equal(dayKey(bounds.start!), '2024-02-29');assert.equal(dayKey(bounds.end),'2024-04-01');
assert.equal(dayKey(progressBounds(leap,'year').start!),'2023-03-31');
const asIso=(y:number,m:number,d:number,h=12)=>new Date(y,m-1,d,h).toISOString();
const rangeRead:any={scope:'guest',templates:[],sessions:[{id:'range',items:[item('range-item',[
 actualSlot('before',asIso(2024,2,28),8,20),actualSlot('start',asIso(2024,2,29,0),8,20),actualSlot('today',asIso(2024,3,31,23),9,21),actualSlot('tomorrow',asIso(2024,4,1,0),8,20),actualSlot('warmup',asIso(2024,3,1),8,20,{is_warmup:1}),actualSlot('incomplete',null,null,null),
 ])]}]};
assert.deepEqual(exerciseActuals(rangeRead,'lift','month',leap).map(row=>row.id),['today','start']);
assert.deepEqual(exerciseActuals(rangeRead,'lift','all',leap).map(row=>row.id),['today','start','before']);
rangeRead.detached=[{id:'detached-set',exerciseId:'lift',reps:8,weightKg:0,completedAt:asIso(2024,3,5)}];
assert.deepEqual(exerciseActuals(rangeRead,'lift','month',leap).map(row=>row.id),['today','detached-set','start']);
assert.equal(exerciseActuals(rangeRead,'lift','month',leap).find(row=>row.id==='detached-set')!.sessionId,'detached');
console.log('Exercise progress range assertions passed');

const duplicateNames=[{id:'a',name:'Same'},{id:'b',name:'Same'},{id:'c',name:'Other'}];
const distinct=distinctTodayWorkouts(duplicateNames,[duplicateNames[0],duplicateNames[1]],['a',null]);
assert.deepEqual(distinct.scheduled.map(item=>item.id),['b']);
assert.deepEqual(distinct.other.map(item=>item.id),['c']);
console.log('Today workout identity deduplication passed');
