import assert from 'node:assert/strict';
import { selectFeaturedWorkout } from '../src/features/workouts/featured-workout.ts';
import type { EffectiveSession, EffectiveTemplate } from '../src/features/workouts/workout-reads.ts';

const template = (id:string, weekdays=0):EffectiveTemplate => ({id,name:id,weekdays,revision:1,items:[],legacy:false});
const session = (sourceTemplateId:string, endedAt:string, state='completed'):EffectiveSession => ({
  id:endedAt,name:sourceTemplateId,sourceTemplateId,sourceRevision:1,revision:1,state,
  startedAt:endedAt,endedAt,items:[],choices:{},legacy:false,
});
const monday = new Date(2026, 11, 28, 12);
const a=template('a',1), b=template('b'), c=template('c');
assert.equal(selectFeaturedWorkout([a,b],[session('b','2026-12-27')],monday),a);
assert.equal(selectFeaturedWorkout([b,c],[session('b','2026-12-25'),session('c','2026-12-27')],monday),c);
assert.equal(selectFeaturedWorkout([b,c],[session('c','2026-12-27','paused')],monday),undefined);
assert.equal(selectFeaturedWorkout([b],[],monday),b);
assert.equal(selectFeaturedWorkout([],[],monday),undefined);
console.log('Featured workout selection checks passed');
