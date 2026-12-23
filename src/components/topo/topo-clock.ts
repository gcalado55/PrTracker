export type TopoClock = { phase: number; timestamp: number };

const CYCLE_MS = 60_000;
const UPDATE_MS = 1000 / 24;

/** Advance once per interval, regardless of how many backdrops request a frame. */
export function advanceTopoClock(clock: TopoClock, timestamp: number): TopoClock {
  'worklet';
  if (clock.timestamp < 0) return { phase: clock.phase, timestamp };
  const elapsed = timestamp - clock.timestamp;
  if (elapsed < UPDATE_MS) return clock;
  return { phase: (clock.phase + elapsed / CYCLE_MS) % 1, timestamp };
}
