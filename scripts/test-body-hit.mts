import assert from 'node:assert/strict';
import { bodyFills } from '../src/features/exercises/gymmane-body-art.ts';
import { contourContains, prepareContours } from '../src/features/exercises/body-hit.ts';

const contours = prepareContours(bodyFills);
for (const [x, y, expected] of [
  [95, 105, 'chest'], [118, 199, 'abdomen'],
  [97, 300, 'quads'], [428, 97, 'trapezius'],
] as const) {
  const hit = [...contours].reverse().find(shape => contourContains({ x, y }, shape.points));
  assert.equal(hit?.key, expected);
}
assert.ok(!contours.some(shape => contourContains({ x: 5, y: 5 }, shape.points)));
console.log('Painted muscle contour checks passed.');
