import assert from 'node:assert/strict';
import { activityDays, activityStatus, activityWeeks, addDays, clockFor, dayKey, daysTrained, futureItems, itemsOn, monthStarts, plannedAhead, planPreviews, selectedDay, sessionPreviews, templatesOn, watchCalendarClock, weekDays, weekMarks, weekSummary, workoutStatus, workoutSummary } from '../src/features/today/today-model.ts';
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
const plans = planPreviews([{ id: 'p2', name: 'Same', weekdays: 0, createdAt: null }, { id: 'p1', name: 'Same', weekdays: 1, createdAt: null }], [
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
const scheduled = activityDays(now, workouts, sets, [{ id: 'p', name: 'Weekend', weekdays: 64 | 32, createdAt: addDays(now, -90) }]);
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
// Screen reader summary: one sentence per week, naming only the days with a status.
const monday = new Date(2026, 9, 5);
const blank = Array.from({ length: 7 }, (_, i) => ({ date: addDays(monday, i), completed: 0, partial: 0, missed: false, future: false }));
const long = (i: number) => addDays(monday, i).toLocaleDateString(undefined, { weekday: 'long' });
const weekOf = `Week of ${monday.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}`;
assert.equal(weekSummary(blank), `${weekOf}: no recorded activity`);
assert.equal(weekSummary(blank.map((day, i) => i === 0 || i === 2 ? { ...day, completed: 1 } : i === 3 ? { ...day, partial: 1 } : i === 4 ? { ...day, missed: true } : day)),
  `${weekOf}: done ${long(0)}, ${long(2)}; partial ${long(3)}; missed ${long(4)}`);
assert.equal(weekSummary([null, null]), '');
// Missed days start the day after a plan was created; an unknown creation date never counts as missed.
const missedWith = (createdAt: Date | null) => activityDays(now, [], [], [{ id: 'p', name: 'Daily', weekdays: 127, createdAt }]).filter(day => day.missed).map(day => dayKey(day.date));
assert.deepEqual(missedWith(now), []);
assert.deepEqual(missedWith(null), []);
assert.deepEqual(missedWith(new Date(2026, 2, 5, 22)), ['2026-03-06', '2026-03-07']);
// Upcoming plans: each weekday once over the next seven days, unless a dated workout already covers it.
const [weekly] = planPreviews([{ id: 'w', name: 'Weekly', weekdays: 1 | 64, createdAt: null }], []);
assert.deepEqual(plannedAhead([weekly], [], now).map(item => dayKey(item.date)), ['2026-03-09', '2026-03-15']);
const covering: Preview = { ...supplied, planId: 'w', date: new Date(2026, 2, 9, 18) };
assert.deepEqual(plannedAhead([weekly], [covering], now).map(item => dayKey(item.date)), ['2026-03-15']);
assert.deepEqual(plannedAhead([weekly], [{ ...covering, planId: 'other' }], now).length, 2);
// A picked day lasts for that date and owner only, so the page never reopens on yesterday.
const pick = { owner: 'me', pickedOn: '2026-03-08', day: '2026-03-04' };
assert.equal(selectedDay(null, 'me', now), '2026-03-08');
assert.equal(selectedDay(pick, 'me', now), '2026-03-04');
assert.equal(selectedDay(pick, 'me', addDays(now, 1)), '2026-03-09');
assert.equal(selectedDay(pick, 'you', now), '2026-03-08');
// Recorded workouts: finished ones report their time and sets, and only planned ones can be started.
const at = (hour: number, minute = 0) => new Date(2026, 2, 8, hour, minute);
const setRow = (id: string, workoutId: string, done: boolean) => ({ id, workoutId, exerciseId: 'e', name: 'Row', position: 0, completedAt: done ? at(9) : null });
const [full, open, future, broken] = sessionPreviews([
  { id: 'full', name: '', planId: null, startedAt: at(8), endedAt: at(9, 12) },
  { id: 'open', name: '', planId: null, startedAt: at(10), endedAt: null },
  { id: 'future', name: '', planId: null, startedAt: at(18), endedAt: null },
  { id: 'broken', name: '', planId: null, startedAt: at(9), endedAt: at(8) },
], [setRow('1', 'full', true), setRow('2', 'full', true), setRow('3', 'open', true), setRow('4', 'open', false)]);
assert.deepEqual([full, open, future, plans[0]].map(item => workoutStatus(item, now)), ['done', 'unfinished', 'planned', 'planned']);
assert.equal(workoutSummary(full, now), 'Done · 1 h 12 min · 2 sets');
assert.equal(workoutSummary(open, now), 'Not finished · 1 of 2 sets');
assert.equal(workoutSummary(broken, now), 'Done');
// Sets logged from exercises: finished, without a duration, and never "still to come" while the clock lags.
const logged = { id: 'logged', name: 'Logged exercises', planId: null, startedAt: at(12, 1), endedAt: at(12, 30), origin: 'exercise' };
const loggedSets = [setRow('a', 'logged', true), { ...setRow('b', 'logged', true), exerciseId: 'other', position: 1 }];
const clock = clockFor(now, [logged]);
assert.equal(clock.getTime(), at(12, 1).getTime());
const [entry] = sessionPreviews([logged], loggedSets);
assert.equal(entry.exercises.length, 2);
assert.equal(entry.durationMinutes, null);
assert.equal(workoutSummary(entry, clock), 'Done · 2 sets');
assert.deepEqual(futureItems([{ ...entry, date: logged.startedAt }], clock), []);
assert.equal(activityStatus(activityDays(clock, [logged], loggedSets).find(day => dayKey(day.date) === dayKey(now))!), 'done');
assert.equal(clockFor(now, [{ ...logged, origin: 'workout' }]), now);
assert.equal(clockFor(now, [{ ...logged, startedAt: addDays(now, 1) }]), now);

// The week strip: Wednesday 16 July 2025, with a plan on Monday, Wednesday and Friday since June.
{
  const wednesday = new Date(2025, 6, 16, 12);
  const week = weekDays(wednesday);
  const plan = { id: 'p', name: 'Push', weekdays: 1 | 4 | 16, createdAt: new Date(2025, 5, 1) };
  const states = (workouts: Parameters<typeof activityDays>[1], sets: Parameters<typeof activityDays>[2], plans = [plan]) =>
    weekMarks(week, wednesday, activityDays(wednesday, workouts, sets, plans), plans, sessionPreviews(workouts, sets));
  assert.deepEqual(states([], []).map(day => day.mark.state), ['missed', 'none', 'open', 'future', 'planned', 'future', 'future']);
  assert.deepEqual(states([], [], []).map(day => day.mark.state), ['none', 'none', 'open', 'future', 'future', 'future', 'future']);
  assert.equal(states([], [], [])[2].status, 'no workout yet');
  assert.equal(states([], [])[4].status, 'workout planned');

  const at = (day: number, hour: number) => new Date(2025, 6, day, hour);
  const workouts = [
    { id: 'a', name: 'Push', planId: 'p', startedAt: at(14, 9), endedAt: at(14, 10) },
    { id: 'b', name: 'Push', planId: 'p', startedAt: at(15, 9), endedAt: null },
    { id: 'c', name: 'Pull', planId: null, startedAt: at(19, 9), endedAt: null },
  ];
  const set = (id: string, position: number, completedAt: Date | null) => ({ id, workoutId: 'b', exerciseId: 'e', name: 'Row', position, completedAt });
  const marks = states(workouts, [set('1', 0, at(15, 9)), set('2', 1, null)]);
  assert.deepEqual(marks[0].mark, { state: 'done' });
  assert.deepEqual(marks[1].mark, { state: 'partial', share: 0.5 });
  assert.deepEqual(marks[5].mark, { state: 'planned' }); // a workout dated Saturday
  assert.equal(daysTrained(activityDays(wednesday, workouts, [set('1', 0, at(15, 9))])), 2);

  // 12 weeks from Monday 28 April: May starts in the first column, June in the fifth, July in the tenth.
  const months = monthStarts(activityWeeks(activityDays(wednesday, [], [])));
  assert.deepEqual(months.flatMap((date, index) => date ? [[index, date.getMonth()]] : []), [[0, 4], [4, 5], [9, 6]]);
  // From Monday 21 April the first column would name April, but May starts in the next one.
  assert.equal(monthStarts(activityWeeks(activityDays(addDays(wednesday, -7), [], [])))[0], null);
  // From Monday 5 May no month begins in the first two columns, so the first is named after its own.
  assert.equal(monthStarts(activityWeeks(activityDays(addDays(wednesday, 7), [], [])))[0]?.getMonth(), 4);
}
console.log('Today calendar assertions passed');
