// node scripts/test-weigh-in-months.mts
import assert from 'node:assert/strict';
import { formatMonthBefore } from '../src/features/weight/format.ts';
import { groupByMonth, yearsOf } from '../src/features/weight/weigh-in-months.ts';
import { formatWeightDifference } from '../src/lib/units.ts';

const w = (id: string, y: number, m: number, d: number, weightKg: number, h = 8) => ({ id, measuredAt: new Date(y, m - 1, d, h), weightKg });

assert.deepEqual(groupByMonth([]), []);
assert.deepEqual(yearsOf([]), []);

// Newest first. Nothing in November, so December compares with October.
const months = groupByMonth([
  w('f', 2027, 1, 1, 80, 0),
  w('e', 2026, 12, 31, 81, 23),
  w('d', 2026, 12, 2, 83),
  w('c', 2026, 10, 20, 84),
  w('b', 2026, 10, 20, 86, 7),
  w('a', 2025, 10, 1, 90),
]);
assert.deepEqual(months.map((m) => m.key), ['2027-01', '2026-12', '2026-10', '2025-10']);
assert.deepEqual(months.map((m) => m.avgKg), [80, 82, 85, 90]);
assert.deepEqual(months.map((m) => m.previous?.avgKg ?? null), [82, 85, 90, null]);
assert.equal(months[1].previous?.start.getMonth(), 9);
assert.deepEqual(yearsOf(months), [2027, 2026, 2025]);
// Each entry knows the weigh-in before it, across months and within a day.
assert.deepEqual(months.flatMap((m) => m.entries.map((e) => e.previous?.id ?? null)), ['e', 'd', 'c', 'b', 'a', null]);
// Changes match the rounded numbers on screen: 81.8 after 82.3 (exact difference 0.42).
assert.equal(formatWeightDifference(81.84, 82.26, 'kg'), '−0.5');
assert.equal(formatWeightDifference(81.6, 81.6, 'kg'), '±0.0');
assert.equal(formatWeightDifference(82.7, 81.9, 'kg'), '+0.8');
// A month is compared by name, with its year when that differs.
assert.doesNotMatch(formatMonthBefore(months[2].start, months[1].start), /\d/);
assert.match(formatMonthBefore(months[3].start, months[2].start), /2025/);
assert.match(formatMonthBefore(months[1].start, months[0].start), /2026/);
console.log('weigh-in months ok');
