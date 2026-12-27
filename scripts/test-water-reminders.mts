/** Checks the drink reminder schedule. Run: node scripts/test-water-reminders.mts */
import assert from 'node:assert/strict';

import {
  DEFAULT_REMINDERS, MAX_PENDING, planChanges, reminderOutdated, reminderTimes, scheduleProblem, wantedReminders,
} from '../src/features/water/reminder-schedule.ts';
import type { GoalChange, WaterEntry } from '../src/features/water/water-model.ts';

const on = { ...DEFAULT_REMINDERS, enabled: true };
const at = (h: number, m = 0, day = 10) => new Date(2026, 5, day, h, m);
const drink = (ml: number, when: Date): WaterEntry => ({ id: String(when.getTime()), at: when, ml });
const goal: GoalChange[] = [{ id: 'g', effectiveOn: '2026-06-01', ml: 2000, setAt: at(8, 0, 1) }];
const wanted = (over: Partial<Parameters<typeof wantedReminders>[0]> = {}) =>
  wantedReminders({ settings: on, userId: 'u1', goals: [], entries: [], unit: 'ml', now: at(6), ...over });
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const onDay = (list: ReturnType<typeof wanted>, day: number) => list.filter((r) => r.at.getDate() === day).map((r) => hhmm(r.at));

// AC-37: exact times, and the limit of 15 a day.
const DEFAULT_TIMES = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00'];
assert.deepEqual(onDay(wanted(), 10), DEFAULT_TIMES);
assert.deepEqual(onDay(wanted(), 11), DEFAULT_TIMES);
const hourly = (start: number, end: number) => ({ enabled: true, start: start * 60, end: end * 60, everyHours: 1 });
assert.equal(reminderTimes(hourly(8, 22)).length, 15);
assert.equal(scheduleProblem(hourly(8, 22)), null);
assert.equal(scheduleProblem(hourly(7, 22)), 'too-many');
assert.equal(scheduleProblem(hourly(9, 9)), 'order');
assert.equal(scheduleProblem(hourly(21, 9)), 'order');
assert.deepEqual(wanted({ settings: DEFAULT_REMINDERS }), []);
assert.deepEqual(wanted({ settings: hourly(7, 22) }), []);

// AC-38: what's left, in the chosen unit; without a goal, a general message.
const left = wanted({ goals: goal, entries: [drink(1250, at(8))], now: at(10) });
assert.equal(left[0].body, '750 ml left to reach your goal today.');
assert.equal(wanted()[0].body, 'Time for some water.');
const oz = wanted({ goals: [{ ...goal[0], ml: 1892.706 }], entries: [drink(946.353, at(8))], now: at(10), unit: 'fl_oz' });
assert.equal(oz[0].body, '32 fl oz left to reach your goal today.');

// AC-39: none left today once the goal is reached, back tomorrow, and back today if undone.
const done = wanted({ goals: goal, entries: [drink(2000, at(8))], now: at(10) });
assert.deepEqual(onDay(done, 10), []);
assert.deepEqual(onDay(done, 11), DEFAULT_TIMES);
assert.deepEqual(onDay(left, 10), DEFAULT_TIMES.slice(1));

// AC-40: a drink at 14:40 prevents 15:00, one at 14:20 doesn't, later ones keep their times.
assert.deepEqual(onDay(wanted({ entries: [drink(250, at(14, 40))], now: at(14, 45) }), 10), ['17:00', '19:00', '21:00']);
assert.deepEqual(onDay(wanted({ entries: [drink(250, at(14, 20))], now: at(14, 45) }), 10), ['15:00', '17:00', '19:00', '21:00']);

// AC-44: later days state the full goal, and three full days follow at the daily limit.
for (const reminder of left.filter((r) => r.at.getDate() !== 10)) assert.equal(reminder.body, 'Your goal today is 2,000 ml.');
const full = wanted({ settings: hourly(8, 22), now: at(6) });
assert.equal(full.length, MAX_PENDING);
for (const day of [10, 11, 12, 13]) assert.equal(onDay(full, day).length, 15);
assert.ok(full.every((r, i) => i === 0 || r.at > full[i - 1].at));

// Daylight saving: never two reminders at the same moment, always in the future.
for (const [month, day] of [[2, 7], [2, 28], [9, 24], [9, 31], [3, 4], [8, 26]]) {
  const now = new Date(2026, month, day, 0, 0);
  const list = wantedReminders({ settings: { ...hourly(0, 14) }, userId: 'u1', goals: [], entries: [], unit: 'ml', now });
  assert.equal(new Set(list.map((r) => r.at.getTime())).size, list.length);
  assert.ok(list.every((r) => r.at > now));
}

// AC-42: changes leave no leftovers or duplicates, and other notifications are untouched.
const asScheduled = (list: ReturnType<typeof wanted>) => list.map((r) => ({ id: r.id, at: r.at.getTime(), body: r.body }));
const before = [...asScheduled(wanted()), { id: 'rest-timer', at: 1, body: 'Rest is over' }];
assert.deepEqual(planChanges(before, wanted()), { cancel: [], add: [] });
const next = wanted({ settings: { ...on, start: 10 * 60 } });
const change = planChanges(before, next);
assert.ok(!change.cancel.includes('rest-timer'));
const apply = (from: typeof before, { cancel, add }: typeof change) => {
  const byId = new Map(from.filter((r) => !cancel.includes(r.id)).map((r) => [r.id, r]));
  for (const r of asScheduled(add)) byId.set(r.id, r);
  return [...byId.values()].filter((r) => r.id !== 'rest-timer').sort((a, b) => a.id.localeCompare(b.id));
};
const sorted = (list: typeof next) => asScheduled(list).sort((a, b) => a.id.localeCompare(b.id));
assert.deepEqual(apply(before, change), sorted(next));
assert.equal(planChanges(before, []).cancel.length, before.length - 1);
// Another account's reminders go too. A changed one is replaced, never cancelled first.
assert.equal(planChanges(before, wanted({ userId: 'u2' })).cancel.length, before.length - 1);
const moved = asScheduled(wanted()).map((r) => ({ ...r, at: r.at + 3_600_000 }));
assert.deepEqual(planChanges(moved, wanted()), { cancel: [], add: wanted() });
assert.deepEqual(apply(moved, planChanges(moved, wanted())), sorted(wanted()));

// A reminder on the phone's list goes once it's from another day, after a drink, or at the goal.
assert.equal(reminderOutdated(at(9), goal, [drink(500, at(8))], at(10)), false);
assert.equal(reminderOutdated(at(9), goal, [drink(500, at(9, 5))], at(10)), true);
assert.equal(reminderOutdated(at(9), goal, [drink(2000, at(8))], at(10)), true);
assert.equal(reminderOutdated(at(9), [], [drink(9000, at(8))], at(10)), false);
assert.equal(reminderOutdated(at(21), goal, [], at(0, 1, 11)), true);

console.log('water reminders ok');
