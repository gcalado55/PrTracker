/** Steps between horizontal grid lines, up to heavy lifts in pounds and beyond. */
const STEPS = [1, 2, 5].flatMap((n) => [-2, -1, 0, 1, 2, 3, 4].map((power) => Number(`${n}e${power}`))).sort((a, b) => a - b);

export type ScaleOptions = {
  /** Least air above and below the values, so a flat line isn't stretched. */
  minPad?: number;
  /** The first step that gives at most 4 lines is used. */
  steps?: readonly number[];
  /** Never go below this, e.g. 0 for values that can't be negative. */
  floor?: number;
};

/** Y range with some air above and below the values, and round grid values inside it. */
export function chartScale(values: readonly number[], { minPad = 0.5, steps = STEPS, floor = -Infinity }: ScaleOptions = {}) {
  if (!values.length) return { lo: 0, hi: 1, ticks: [] as number[] };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max((max - min) * 0.15, minPad);
  const lo = Math.max(min - pad, floor);
  const hi = max + pad;
  const step = steps.find((s) => (hi - lo) / s <= 4) ?? steps[steps.length - 1];
  const ticks: number[] = [];
  // Counting whole steps, not adding them up, so no tick is lost to rounding.
  for (let i = Math.ceil(lo / step); i * step <= hi; i++) ticks.push(Math.round(i * step * 1000) / 1000);
  return { lo, hi, ticks };
}
