import assert from 'node:assert/strict';
import { advanceTopoClock, ANDROID_UPDATE_MS, type TopoClock, UPDATE_MS } from '../src/components/topo/topo-clock.ts';

function simulate(backdrops: number, duration: number, updateMs: number) {
  let clock: TopoClock = { phase: 0, timestamp: -1 };
  let updates = 0;
  for (let time = 0; time <= duration; time += 10) {
    for (let i = 0; i < backdrops; i++) {
      const next = advanceTopoClock(clock, time, updateMs);
      if (next.phase !== clock.phase) updates++;
      clock = next;
    }
  }
  return { clock, updates };
}

for (const updateMs of [UPDATE_MS, ANDROID_UPDATE_MS]) {
  const single = simulate(1, 30_000, updateMs);
  assert.deepEqual(simulate(5, 30_000, updateMs), single, 'overlapping backdrops must share one clock');
  assert.ok(Math.abs(single.clock.phase - 0.5) < 0.003, '30 seconds should be half a loop at any update rate');
  assert.ok(single.updates <= 30_000 / updateMs, 'updates must stay within the rate');

  const paused = { ...single.clock, timestamp: -1 };
  const resumed = advanceTopoClock(paused, 120_000, updateMs);
  assert.equal(resumed.phase, single.clock.phase, 'paused time must not advance the wave');
  assert.ok(advanceTopoClock(resumed, 120_000 + updateMs + 10, updateMs).phase > resumed.phase);
}
console.log('Topo clock assertions passed');
