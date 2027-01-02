import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) {
  if (specifier === '../workouts/progression' || specifier === './workout-model') return next(specifier + '.ts', context);
  return next(specifier, context);
}});
const { heatBounds, heatGroup, muscleHeat } = await import('../src/features/exercises/muscle-heat.ts');
assert.equal(heatGroup('mid_chest', 'chest'), 'mid_chest');
assert.equal(heatGroup('upper_chest', 'chest'), 'upper_chest');
assert.equal(heatGroup('lower_chest', 'chest'), 'lower_chest');
assert.equal(heatGroup('traps', 'back'), 'trapezius');
assert.equal(heatGroup('front_delts', 'shoulders'), 'shoulders');
assert.equal(heatGroup('adductors', 'legs'), null);
const { start, end } = heatBounds(new Date(2026, 11, 31, 12), 'week');
assert.equal(start.getDay(), 1);
assert.equal(end.getDate(), 1);
const stamp = new Date(2026, 11, 30, 12).toISOString();
const slot = { id: 's', position: 0, reps: 8, weightKg: 20, completedAt: stamp, legacy: null };
const item = { exerciseId: 'chest', slots: [slot, { ...slot, legacy: { is_warmup: true } }] };
const read = { scope: 'guest', templates: [], sessions: [
  { state: 'completed', items: [item, { exerciseId: 'back', slots: [slot, slot] }] },
  { state: 'active', items: [item] },
], detached: [] };
const exercises = [{ id: 'chest', muscle: 'mid_chest', body_region: 'chest' }, { id: 'back', muscle: 'traps', body_region: 'back' }];
assert.deepEqual(muscleHeat(read as never, exercises as never, start, end), {
  counts: { mid_chest: 1, trapezius: 2 }, intensity: { mid_chest: 0.5, trapezius: 1 },
});
assert.deepEqual(muscleHeat(read as never, exercises as never, end, new Date(end.getTime()+86400000)).counts, {});
console.log('Muscle heat tests passed.');
