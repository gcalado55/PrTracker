import assert from 'node:assert/strict';
import { advanceTopoClock, type TopoClock } from '../src/components/topo/topo-clock.ts';

function simulate(backdrops: number, duration: number) {
  let clock: TopoClock = { phase: 0, timestamp: -1 };
  for (let time = 0; time <= duration; time += 10) {
    for (let i = 0; i < backdrops; i++) clock = advanceTopoClock(clock, time);
  }
  return clock;
}

const single = simulate(1, 30_000);
assert.deepEqual(simulate(5, 30_000), single, 'overlapping backdrops must share one clock');
assert.ok(Math.abs(single.phase - 0.5) < 0.001, '30 seconds should be half a loop');

const paused = { ...single, timestamp: -1 };
const resumed = advanceTopoClock(paused, 120_000);
assert.equal(resumed.phase, single.phase, 'paused time must not advance the wave');
assert.ok(advanceTopoClock(resumed, 120_050).phase > resumed.phase);
console.log('Topo clock assertions passed');
