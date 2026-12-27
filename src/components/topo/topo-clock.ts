export type TopoClock = { phase: number; timestamp: number };

const CYCLE_MS = 60_000;
export const UPDATE_MS = 1000 / 24;
/**
 * On Android each update redraws the whole SVG in software on the main thread
 * (about 10 ms on an emulator), so update less often there. The wave keeps its
 * speed, and a line moves about a pixel per update at most.
 */
export const ANDROID_UPDATE_MS = 1000 / 8;

/** Advance once per interval, regardless of how many backdrops request a frame. */
export function advanceTopoClock(clock: TopoClock, timestamp: number, updateMs: number): TopoClock {
  'worklet';
  if (clock.timestamp < 0) return { phase: clock.phase, timestamp };
  const elapsed = timestamp - clock.timestamp;
  if (elapsed < updateMs) return clock;
  return { phase: (clock.phase + elapsed / CYCLE_MS) % 1, timestamp };
}
