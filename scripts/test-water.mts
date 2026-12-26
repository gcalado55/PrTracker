// Water totals, goals, periods and units. Run: node scripts/test-water.mts
// Also run it with TZ=America/New_York, which has daylight saving changes.
import assert from 'node:assert/strict';
import { parseTimestamp } from '../src/db/time.ts';
import { clockText, parseClock } from '../src/features/water/clock.ts';
import {
  addDays, barsIn, dayKey, drinkDays, entriesOn, fillOf, goalOn, goalReached, hasNewer, hasOlder, parseDayKey, periodOf, shiftPeriod, startOfDay,
  sumMl, summarizePeriod, timeOn, totalsByDay,
} from '../src/features/water/water-model.ts';
import type { GoalChange, WaterEntry } from '../src/features/water/water-model.ts';
import {
  editableVolume, ENTRY_ML, formatVolume, formatVolumeLeft, GOAL_ML, limitsLabel, parseVolume, QUICK_AMOUNTS, resolveVolumeUnit, SUGGESTED_GOAL, toMl,
} from '../src/lib/volume.ts';

let next = 0;
const entry = (at: Date, ml: number): WaterEntry => ({ id: `e${next++}`, at, ml });
const goal = (effectiveOn: string, ml: number | null, setAt = new Date(2026, 0, 1)): GoalChange => ({ id: `g${next++}`, effectiveOn, ml, setAt });

// Units and limits (AC-8, AC-15, AC-24).
assert.equal(resolveVolumeUnit(null, 'kg'), 'ml');
assert.equal(resolveVolumeUnit(null, 'lb'), 'fl_oz');
assert.equal(resolveVolumeUnit('ml', 'lb'), 'ml');
assert.equal(parseVolume('250', 'ml', ENTRY_ML), 250);
assert.equal(parseVolume('8.5', 'fl_oz', ENTRY_ML), parseVolume(' 8,5 ', 'fl_oz', ENTRY_ML));
assert.equal(parseVolume('10', 'ml', ENTRY_ML), 10);
assert.equal(parseVolume('3000', 'ml', ENTRY_ML), 3000);
for (const bad of ['', ' ', 'abc', '-5', '9', '9.99', '3001', '1.2.3', '1e3']) assert.equal(parseVolume(bad, 'ml', ENTRY_ML), null, bad);
assert.equal(parseVolume('500', 'ml', GOAL_ML), 500);
assert.equal(parseVolume('10000', 'ml', GOAL_ML), 10000);
assert.equal(parseVolume('499', 'ml', GOAL_ML), null);
assert.equal(parseVolume('10001', 'ml', GOAL_ML), null);
for (const limits of [ENTRY_ML, GOAL_ML]) {
  // Both ends named in the message are accepted.
  for (const unit of ['ml', 'fl_oz'] as const) {
    const [min, max] = limitsLabel(limits, unit).match(/[\d.,]+\d|\d/g)!.map((n) => n.replace(/,/g, ''));
    assert.notEqual(parseVolume(min, unit, limits), null, `${unit} ${min}`);
    assert.notEqual(parseVolume(max, unit, limits), null, `${unit} ${max}`);
  }
}
for (const oz of [0.4, 8, 8.5, 12, 16, 16.9, 33.8, 64, 101.4]) {
  assert.equal(editableVolume(toMl(oz, 'fl_oz'), 'fl_oz'), String(oz));
  assert.equal(formatVolume(toMl(oz, 'fl_oz'), 'fl_oz'), `${oz} fl oz`);
}
// Eight 8 fl oz drinks reach a 64 fl oz goal.
const eight = Array.from({ length: 8 }, () => entry(new Date(2026, 5, 1, 9), toMl(QUICK_AMOUNTS.fl_oz[0], 'fl_oz')));
// The remainder adds up with the amounts on screen, and is never "0 to go".
assert.equal(formatVolumeLeft(1330.5, 2000, 'ml'), '669 ml');
assert.equal(formatVolumeLeft(1999.7, 2000, 'ml'), '1 ml');
assert.equal(formatVolumeLeft(toMl(40.5, 'fl_oz'), toMl(64, 'fl_oz'), 'fl_oz'), '23.5 fl oz');
assert.ok(goalReached(sumMl(eight), toMl(SUGGESTED_GOAL.fl_oz, 'fl_oz')));
assert.ok(!goalReached(sumMl(eight.slice(1)), toMl(SUGGESTED_GOAL.fl_oz, 'fl_oz')));

// The fill (AC-13, AC-14).
assert.deepEqual([0, 500, 2000, 2600].map((total) => fillOf(total, 2000)), [0, 0.25, 1, 1]);
assert.equal(fillOf(500, null), null);

// Goal history (AC-16).
const goals = [goal('2026-06-10', 3000), goal('2026-06-01', 2000)];
assert.equal(goalOn(goals, '2026-05-31'), null);
assert.equal(goalOn(goals, '2026-06-09'), 2000);
assert.equal(goalOn(goals, '2026-06-10'), 3000);
assert.ok(goalReached(2500, goalOn(goals, '2026-06-09')!));
assert.ok(!goalReached(2500, goalOn(goals, '2026-06-10')!));
const removed = [...goals, goal('2026-06-12', null)];
assert.equal(goalOn(removed, '2026-06-11'), 3000);
assert.equal(goalOn(removed, '2026-06-12'), null);
// Two changes on one day: the later one wins, whatever the order they arrive in.
const sameDay = [goal('2026-06-01', 2500, new Date(2026, 5, 1, 12)), goal('2026-06-01', 1500, new Date(2026, 5, 1, 9))];
assert.equal(goalOn(sameDay, '2026-06-01'), 2500);
assert.equal(goalOn([...sameDay].reverse(), '2026-06-01'), 2500);

// Midnight (AC-23), with timestamps as the phone writes them and as Postgres sends them.
const late = new Date(2026, 5, 1, 23, 59);
const midnight = new Date(2026, 5, 2, 0, 0);
const fromServer = (d: Date) => parseTimestamp(d.toISOString().replace('Z', '000Z'));
for (const read of [(d: Date) => parseTimestamp(d.toISOString()), fromServer]) {
  const both = [entry(read(late), 100), entry(read(midnight), 200)];
  assert.deepEqual(entriesOn(both, late).map((e) => e.ml), [100]);
  assert.deepEqual(entriesOn(both, midnight).map((e) => e.ml), [200]);
}
// Newest first (AC-9).
assert.deepEqual(entriesOn([entry(new Date(2026, 5, 1, 8), 1), entry(new Date(2026, 5, 1, 18), 2)], late).map((e) => e.ml), [2, 1]);
assert.equal(timeOn(late, 24, 0), null);
assert.equal(timeOn(late, 7, 60), null);
assert.equal(timeOn(late, 7, 5)!.getTime(), new Date(2026, 5, 1, 7, 5).getTime());

// Periods (AC-17, AC-20).
const now = new Date(2026, 11, 26, 15); // a Saturday
const week = periodOf('week', now);
assert.equal(dayKey(week.start), '2026-12-21');
assert.equal(dayKey(addDays(week.end, -1)), '2026-12-27');
assert.equal(barsIn(week, new Map(), [], now).length, 7);
assert.deepEqual(barsIn(week, new Map(), [], now).map((b) => b.future), [false, false, false, false, false, false, true]);
assert.equal(barsIn(periodOf('month', new Date(2028, 1, 5)), new Map(), [], now).length, 29);
assert.equal(barsIn(periodOf('year', now), new Map(), [], now).length, 12);
assert.equal(dayKey(shiftPeriod(periodOf('month', new Date(2026, 2, 31)), -1).start), '2026-02-01');
assert.equal(dayKey(shiftPeriod(periodOf('year', now), -1).start), '2025-01-01');
for (const kind of ['week', 'month', 'year'] as const) {
  const period = periodOf(kind, now);
  assert.deepEqual(shiftPeriod(shiftPeriod(period, -1), 1), period);
  assert.ok(!hasNewer(period, now));
  assert.ok(hasNewer(shiftPeriod(period, -1), now));
  assert.ok(!hasOlder(period, null));
  assert.ok(!hasOlder(period, period.start));
  assert.ok(hasOlder(period, addDays(period.start, -1)));
}

// Daylight saving: one position per day, all at midnight.
for (const date of [new Date(2026, 2, 8, 12), new Date(2026, 10, 1, 12)]) {
  const bars = barsIn(periodOf('week', date), new Map(), [], now);
  assert.equal(new Set(bars.map((b) => dayKey(b.start))).size, 7);
  assert.ok(bars.every((b) => b.start.getHours() === 0));
}
if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'America/New_York') {
  const spring = new Date(2026, 2, 8);
  assert.equal(addDays(spring, 1).getTime() - spring.getTime(), 23 * 60 * 60 * 1000);
  assert.deepEqual(entriesOn([entry(new Date(2026, 2, 8, 23, 30), 5)], spring).map((e) => e.ml), [5]);
}

// Average and goal days, the exact example in AC-22.
const thursday = new Date(2026, 11, 24, 12);
const monday = new Date(2026, 11, 21, 9);
const logged = [entry(monday, 1000), entry(addDays(monday, 2), 2000), entry(thursday, 500)];
const always = [goal('2026-01-01', 2000)];
const sum = (entries: WaterEntry[]) => summarizePeriod(periodOf('week', thursday), totalsByDay(entries), always, monday, thursday);
assert.deepEqual(sum(logged), { averageMl: 1500, goalDays: 1, goalDaysOf: 3 });
assert.deepEqual(sum([...logged, entry(thursday, 1500)]), { averageMl: 1500, goalDays: 2, goalDaysOf: 4 });
// Days before the first entry, and days without a goal, are not counted.
assert.deepEqual(summarizePeriod(periodOf('month', thursday), totalsByDay(logged), always, monday, thursday).goalDaysOf, 3);
assert.deepEqual(summarizePeriod(periodOf('week', thursday), totalsByDay(logged), [], monday, thursday), { averageMl: 1500, goalDays: 0, goalDaysOf: 0 });
assert.deepEqual(summarizePeriod(periodOf('week', thursday), new Map(), always, null, thursday), { averageMl: null, goalDays: 0, goalDaysOf: 0 });

// Bars (AC-18, AC-19).
const day = barsIn(periodOf('week', thursday), totalsByDay(logged), always, thursday);
assert.deepEqual(day.map((b) => b.ml), [1000, null, 2000, 500, null, null, null]);
assert.deepEqual(day.map((b) => b.reached), [false, false, true, false, false, false, false]);
assert.deepEqual(day.map((b) => b.goalMl), [2000, 2000, 2000, 2000, null, null, null]);
const stepped = [goal('2026-11-15', 2000), goal('2026-12-10', 2500), goal('2027-01-01', 9000)];
const november = entry(new Date(2026, 10, 3), 1800);
const year = barsIn(periodOf('year', thursday), totalsByDay([november, ...logged]), stepped, thursday);
assert.equal(year[10].ml, 1800);
assert.equal(year[11].ml, 1500, 'the current day is left out of its month');
assert.deepEqual(year.slice(9).map((b) => b.goalMl), [null, 2000, 2500]);
assert.equal(dayKey(startOfDay(now)), '2026-12-26');

// Times of day on both clock styles.
assert.deepEqual(parseClock({ hours: '23', minutes: '59', pm: null }), { hours: 23, minutes: 59 });
assert.deepEqual(parseClock({ hours: '7', minutes: '', pm: null }), { hours: 7, minutes: 0 });
assert.deepEqual(parseClock({ hours: '12', minutes: '05', pm: false }), { hours: 0, minutes: 5 });
assert.deepEqual(parseClock({ hours: '12', minutes: '05', pm: true }), { hours: 12, minutes: 5 });
for (const wrong of [['24', '0', null], ['9', '60', null], ['', '10', null], ['13', '0', true], ['0', '0', false]] as const) {
  assert.equal(parseClock({ hours: wrong[0], minutes: wrong[1], pm: wrong[2] }), null);
}
for (let hour = 0; hour < 24; hour++) {
  for (const twelve of [true, false]) assert.deepEqual(parseClock(clockText(hour, 5, twelve)), { hours: hour, minutes: 5 });
}

// The Drinks screen: days newest first, each measured against its own goal.
const drank = (id: string, at: Date, ml: number) => ({ id, at, ml });
const listed = drinkDays(
  [drank('a', new Date(2026, 5, 9, 9), 1000), drank('b', new Date(2026, 5, 9, 12), 500), drank('c', new Date(2026, 5, 11, 23, 59), 1500)],
  [{ id: 'g1', effectiveOn: '2026-06-01', ml: 1500, setAt: new Date(2026, 5, 1) }, { id: 'g2', effectiveOn: '2026-06-10', ml: 2000, setAt: new Date(2026, 5, 10) }]
);
assert.deepEqual(listed.map((d) => [d.key, d.totalMl, d.reached, d.entries.map((e) => e.id)]), [
  ['2026-06-11', 1500, false, ['c']],
  ['2026-06-09', 1500, true, ['b', 'a']],
]);
assert.equal(parseDayKey('2026-02-30'), null);
assert.equal(parseDayKey(undefined), null);
assert.equal(dayKey(parseDayKey('2026-12-26')!), '2026-12-26');

console.log('water calculations ok');
