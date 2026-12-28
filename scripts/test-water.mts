// Water totals, goals, periods and units. Run: node scripts/test-water.mts
// Also run it with TZ=America/New_York, which has daylight saving changes.
import assert from 'node:assert/strict';
import { parseTimestamp } from '../src/db/time.ts';
import { clockText, parseClock } from '../src/features/water/clock.ts';
import {
  addDays, barsIn, dayKey, drinkDays, editedTime, entriesOn, fillOf, goalOn, goalPercent, goalReached, hasNewer, hasOlder, parseDayKey, periodOf, sameDayInWeek, shiftPeriod, startOfDay,
  sumMl, summarizePeriod, timeOn, totalsByDay, weekMarks,
} from '../src/features/water/water-model.ts';
import { limitSwing, MAX_TILT, middleHeight, surfaceTilt } from '../src/features/water/water-tilt.ts';
import type { GoalChange, WaterEntry } from '../src/features/water/water-model.ts';
import {
  editableVolume, ENTRY_ML, formatVolume, formatVolumeLeft, GOAL_ML, limitsLabel, parseEditedVolume, parseVolume, QUICK_AMOUNTS, resolveVolumeUnit, SUGGESTED_GOAL, toMl,
} from '../src/lib/volume.ts';

let next = 0;
const entry = (at: Date, ml: number): WaterEntry => ({ id: `e${next++}`, at, ml });
const goal = (effectiveOn: string, ml: number | null, setAt = new Date(2026, 0, 1)): GoalChange => ({ id: `g${next++}`, effectiveOn, ml, setAt });

// The tilted glass (AC-47).
{
  const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b}`);
  const g = 9.81, deg = Math.PI / 180;
  // Gravity along the screen with the phone turned clockwise and leaning back.
  const held = (turn: number, lean = 0) => surfaceTilt(g * Math.cos(lean * deg) * Math.sin(turn * deg), -g * Math.cos(lean * deg) * Math.cos(turn * deg));
  assert.equal(held(0), 0);
  // The surface turns the other way than the phone, by as much.
  near(held(20), -20 * deg, 1e-9, 'clockwise');
  near(held(-20), 20 * deg, 1e-9, 'counterclockwise');
  near(held(20, 50), -20 * deg, 1e-9, 'leaning back while reading');
  near(held(80), -MAX_TILT, 1e-9, 'limit');
  // Flat on a table: level, whatever the noise says.
  assert.equal(surfaceTilt(0, 0), 0);
  assert.equal(surfaceTilt(0.3, 0.2), 0);
  // No jumps on the way round, upside down included.
  for (let turn = -180; turn < 180; turn++) near(held(turn), held(turn + 1), 1.01 * deg, `turning past ${turn}`);
  for (let lean = 0; lean < 90; lean++) near(held(25, lean), held(25, lean + 1), 2 * deg, `leaning past ${lean}`);
  assert.equal(limitSwing(0.1), 0.1);
  assert.ok(limitSwing(2) < 45 * deg && limitSwing(-2) === -limitSwing(2));

  // The tilted glass holds as much as the level one, from empty to full.
  const width = 120, height = 168, steps = 4000;
  for (const level of [0, 2, 20, 42, 84, 126, 158, 168]) {
    for (const angle of [0, 5, 15, 30, 40, -30]) {
      const middle = middleHeight(level, angle * deg, width, height);
      let area = 0;
      for (let i = 0; i < steps; i++) {
        const x = ((i + 0.5) / steps - 0.5) * width;
        area += Math.min(height, Math.max(0, middle - x * Math.tan(angle * deg))) * (width / steps);
      }
      near(area / width, level, 0.05, `level ${level} at ${angle}°`);
    }
  }
}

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

// The percentage agrees with the result: ounces add up to a hair under the goal.
const eightGlasses = toMl(8, 'fl_oz') * 8;
const ounceGoal = toMl(64, 'fl_oz');
assert.equal(goalReached(eightGlasses, ounceGoal), true);
assert.equal(goalPercent(eightGlasses, ounceGoal), 100);
assert.equal(goalPercent(1999, 2000), 99);
assert.equal(goalPercent(0, 2000), 0);
assert.equal(goalPercent(2600, 2000), 130);
assert.equal(goalPercent(1.1 * 1000, 1100), 100);

// Saving a goal or a drink without touching the amount keeps it exactly.
assert.equal(parseEditedVolume(editableVolume(2000, 'fl_oz'), 'fl_oz', GOAL_ML, 2000), 2000);
assert.equal(parseEditedVolume('64', 'fl_oz', GOAL_ML, 2000), toMl(64, 'fl_oz'));
assert.equal(parseEditedVolume('64', 'fl_oz', GOAL_ML, null), toMl(64, 'fl_oz'));
assert.equal(parseEditedVolume('1', 'ml', GOAL_ML, 2000), null);

// An untouched time keeps its seconds, also in the hour that happens twice when clocks go back.
const exactTime = new Date(2026, 5, 9, 8, 15, 42);
assert.equal(editedTime(exactTime, new Date(2026, 5, 9), 8, 15), exactTime);
assert.deepEqual(editedTime(exactTime, new Date(2026, 5, 8), 8, 15), new Date(2026, 5, 8, 8, 15));
assert.deepEqual(editedTime(exactTime, new Date(2026, 5, 9), 8, 16), new Date(2026, 5, 9, 8, 16));
assert.deepEqual(editedTime(null, new Date(2026, 5, 9), 8, 15), new Date(2026, 5, 9, 8, 15));
const secondOneThirty = new Date(Date.UTC(2026, 10, 1, 6, 30));
assert.equal(editedTime(secondOneThirty, secondOneThirty, secondOneThirty.getHours(), 30)!.getTime(), secondOneThirty.getTime());

// This month with drinks from today only isn't "nothing logged", and has no average yet.
const december = (days: [string, number][]) => barsIn(periodOf('year', new Date(2026, 11, 26)), new Map(days), [], new Date(2026, 11, 26, 12))[11];
assert.deepEqual([december([['2026-12-26', 500]]).ml, december([['2026-12-26', 500]]).todayOnly], [null, true]);
assert.deepEqual([december([]).ml, december([]).todayOnly], [null, false]);
assert.deepEqual([december([['2026-12-25', 900], ['2026-12-26', 500]]).ml, december([['2026-12-25', 900], ['2026-12-26', 500]]).todayOnly], [900, false]);

// The week on Log (AC-52, AC-53). Thursday, with a goal from Tuesday on that changes on Wednesday.
{
  const now = new Date(2026, 11, 24, 15);
  const goals = [goal('2026-12-22', 2000), goal('2026-12-23', 1000)];
  const at = (dayOfMonth: number, ml: number) => entry(new Date(2026, 11, dayOfMonth, 10), ml);
  const marks = weekMarks(periodOf('week', now), totalsByDay([at(21, 900), at(22, 500), at(23, 1000), at(24, 250), at(24, 250)]), goals, new Date(2026, 11, 21, 10), now);
  assert.deepEqual(marks.map((m) => m.state), ['logged', 'partial', 'reached', 'partial', 'future', 'future', 'future']);
  assert.deepEqual(marks.map((m) => m.share), [0, 0.25, 1, 0.5, 0, 0, 0]);
  assert.deepEqual(marks.map((m) => m.isToday), [false, false, false, true, false, false, false]);
  assert.deepEqual(marks.map((m) => m.ml), [900, 500, 1000, 500, null, null, null]);
  // Nothing logged: missed from the day of the first drink, with or without a goal, but not before it. Today is still open.
  const without = (first: Date | null) => weekMarks(periodOf('week', now), new Map(), goals, first, now).map((m) => m.state).slice(0, 4);
  assert.deepEqual(without(new Date(2026, 11, 1, 9)), ['missed', 'missed', 'missed', 'open']);
  assert.deepEqual(without(new Date(2026, 11, 22, 23, 30)), ['none', 'missed', 'missed', 'open']);
  assert.deepEqual(without(null), ['none', 'none', 'none', 'open']);
  // More than the goal is still one full ring.
  assert.equal(weekMarks(periodOf('week', now), totalsByDay([at(23, 5000)]), goals, null, now)[2].share, 1);

  // The arrows keep the weekday, and stop at today.
  assert.deepEqual(sameDayInWeek(new Date(2026, 11, 24), -1, now), new Date(2026, 11, 17));
  assert.deepEqual(sameDayInWeek(new Date(2026, 11, 15), 1, now), new Date(2026, 11, 22));
  assert.deepEqual(sameDayInWeek(new Date(2026, 11, 20), 1, now), new Date(2026, 11, 24));
  assert.deepEqual(sameDayInWeek(new Date(2027, 0, 2), -1, new Date(2027, 0, 2, 9)), new Date(2026, 11, 26));
  // Across daylight saving changes: always midnight, always the same weekday.
  for (const start of [new Date(2026, 2, 12), new Date(2026, 9, 29), new Date(2026, 2, 26), new Date(2026, 9, 22)]) {
    const later = sameDayInWeek(start, 1, now);
    assert.deepEqual([later.getHours(), later.getDay()], [0, start.getDay()]);
    assert.deepEqual(sameDayInWeek(later, -1, now), start);
  }

  // Today's bar is unfinished until its goal is reached (AC-56). A month of a year never is.
  const open = (ml: number, on: GoalChange[]) => barsIn(periodOf('week', now), totalsByDay([at(22, 100), at(24, ml)]), on, now).map((b) => b.unfinished);
  assert.deepEqual(open(500, goals), [false, false, false, true, false, false, false]);
  assert.deepEqual(open(500, []), [false, false, false, true, false, false, false]);
  assert.ok(!open(1000, goals).includes(true));
  assert.ok(!barsIn(periodOf('year', now), totalsByDay([at(24, 500)]), goals, now).some((b) => b.unfinished));
}

console.log('water calculations ok');
