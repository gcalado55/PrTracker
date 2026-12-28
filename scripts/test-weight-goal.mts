// The goal on Progress: the scale's needle, the share done and what's left. Run: node scripts/test-weight-goal.mts
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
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
const { goalProgress, weightDial } = await import('../src/features/weight/log-insights.ts');
const { formatWeightLeft, toKg } = await import('../src/lib/units.ts');


const gain = { startKg: 80, goalKg: 90 };
const lose = { startKg: 90, goalKg: 80 };
const at = (goal: { startKg: number; goalKg: number }, kg: number) => {
  const { done, percent, reached } = goalProgress(goal, kg, null);
  return { angle: Math.round(weightDial(goal, kg, 'kg').angle * 100) / 100, done: Math.round(done * 1000) / 1000, percent, reached };
};

// Gaining comes from the left, losing from the right; the goal is straight up.
assert.deepEqual(at(gain, 80), { angle: -120, done: 0, percent: 0, reached: false });
assert.deepEqual(at(gain, 85), { angle: -60, done: 0.5, percent: 50, reached: false });
assert.deepEqual(at(gain, 90), { angle: 0, done: 1, percent: 100, reached: true });
assert.deepEqual(at(lose, 90), { angle: 120, done: 0, percent: 0, reached: false });
assert.deepEqual(at(lose, 85), { angle: 60, done: 0.5, percent: 50, reached: false });
assert.deepEqual(at(lose, 80), { angle: 0, done: 1, percent: 100, reached: true });

// Past the goal it's past the top.
assert.deepEqual(at(gain, 91), { angle: 12, done: 1, percent: 100, reached: true });
assert.deepEqual(at(lose, 79), { angle: -12, done: 1, percent: 100, reached: true });

// The dial reaches 10 kg to each side of the goal, and the starting weight and further when needed.
const dial = (startKg: number, goalKg: number, kg: number, unit: 'kg' | 'lb' = 'kg') => {
  const { angle, ...rest } = weightDial({ startKg, goalKg }, kg, unit);
  return { angle: Math.round(angle * 10) / 10, ...rest };
};
assert.deepEqual(dial(81.6, 86, 81.6), { angle: -52.8, goal: '86', side: -1 });
assert.deepEqual(dial(90, 86.4, 88.4), { angle: 24, goal: '86.4', side: 1 });
assert.deepEqual(dial(81.6, 100, 81.6), { angle: -110.4, goal: '100', side: -1 });
assert.deepEqual(dial(81.6, 100, 75), { angle: -100, goal: '100', side: -1 });
// On the way there its reach stays as it is.
assert.deepEqual(dial(81.6, 100, 99), { angle: -6, goal: '100', side: -1 });
// Pounds have round steps of their own, and saving them in kg doesn't push the dial a step out.
assert.deepEqual(dial(toKg(200, 'lb'), toKg(180, 'lb'), toKg(190, 'lb'), 'lb'), { angle: 60, goal: '180', side: 1 });
// The needle never leaves the dial.
assert.equal(dial(500, 20, 500).angle, 115.2);
assert.equal(dial(500, 20, 500, 'lb').angle, 105.8);

// 100% only at the goal, and no percent lost to binary fractions.
assert.equal(at(gain, 89.99).percent, 99);
for (let i = 0; i <= 100; i++) assert.equal(goalProgress({ startKg: 81.6, goalKg: 91.6 }, 81.6 + i / 10, null).percent, i);

// A goal at the starting weight: up at the goal, and moving off it is neither 100% nor off the scale.
const keep = { startKg: 80, goalKg: 80 };
assert.deepEqual(at(keep, 80), { angle: 0, done: 1, percent: 100, reached: true });
assert.deepEqual(at(keep, 79), { angle: -12, done: 0, percent: 0, reached: false });

// What's left matches the two weights on screen, and never reads as reached.
assert.equal(formatWeightLeft(84, 86, 'kg'), '2.0 kg');
assert.equal(formatWeightLeft(84.04, 86, 'kg'), '2.0 kg');
assert.equal(formatWeightLeft(85.98, 86, 'kg'), '0.1 kg');
assert.equal(formatWeightLeft(toKg(185.2, 'lb'), toKg(189.6, 'lb'), 'lb'), '4.4 lb');
assert.equal(formatWeightLeft(toKg(189.58, 'lb'), toKg(189.6, 'lb'), 'lb'), '0.1 lb');
// Logging exactly the goal reaches it, in pounds too.
assert.equal(goalProgress({ startKg: toKg(170, 'lb'), goalKg: toKg(180, 'lb') }, toKg(180, 'lb'), null).reached, true);

console.log('weight goal: ok');
