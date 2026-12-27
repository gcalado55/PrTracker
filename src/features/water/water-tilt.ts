// The water in the glass when the phone is tilted. No React, no sensor. Run on the UI thread, hence 'worklet'.

/** The surface follows the phone up to this angle. */
export const MAX_TILT = Math.PI / 6;
/** The slosh may swing this far past it for a moment. */
const MAX_SWING = Math.PI / 4.5;
const GRAVITY = 9.81;

/**
 * How far to turn the surface on screen so it stays level in the world, in
 * radians (clockwise is positive). `x` and `y` are gravity along the screen,
 * to the right and up: an upright phone reads (0, -9.81) on iOS and Android.
 */
export function surfaceTilt(x: number, y: number): number {
  'worklet';
  // Lying flat, gravity points through the screen and no side is "down": ease to level.
  const upright = Math.min(1, Math.max(0, (Math.hypot(x, y) / GRAVITY - 0.15) / 0.35));
  const turned = Math.atan2(x, -y);
  const size = Math.abs(turned);
  // Past a quarter turn it eases back, so upside down doesn't flip from one side to the other.
  const tilt = size <= Math.PI / 2 ? Math.min(size, MAX_TILT) : (MAX_TILT * (Math.PI - size)) / (Math.PI / 2);
  return tilt === 0 || upright === 0 ? 0 : -Math.sign(turned) * tilt * upright;
}

export function limitSwing(tilt: number): number {
  'worklet';
  return Math.min(MAX_SWING, Math.max(-MAX_SWING, tilt));
}

/**
 * The height of the surface in the middle of a `width` × `height` glass, so
 * that the tilted glass holds as much as it does with a level surface at
 * `level`. It's `level` itself until the water leaves a bottom corner or
 * reaches the rim; then the water, or the air above it, is a triangle.
 */
export function middleHeight(level: number, tilt: number, width: number, height: number): number {
  'worklet';
  const slope = Math.abs(Math.tan(tilt));
  const rise = (width / 2) * slope;
  if (level < rise) return Math.sqrt(2 * width * Math.max(0, level) * slope) - rise;
  const air = height - level;
  if (air < rise) return height + rise - Math.sqrt(2 * width * Math.max(0, air) * slope);
  return level;
}
