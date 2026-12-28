/**
 * Weights are stored in kg everywhere (database and phone). Pounds exist only
 * on screen, following the user's `profiles.unit_pref`.
 */
export type WeightUnit = 'kg' | 'lb';

/** Exact, by definition of the international pound. */
export const KG_PER_LB = 0.45359237;

/** What the database accepts for a body weight (body_weights check constraint). */
export const BODY_WEIGHT_KG = { min: 20, max: 500 } as const;

/** kg → the user's unit. */
export function fromKg(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? kg : kg / KG_PER_LB;
}

/** The user's unit → kg, rounded to grams so lb values round-trip cleanly. */
export function toKg(value: number, unit: WeightUnit): number {
  const kg = unit === 'kg' ? value : value * KG_PER_LB;
  return Math.round(kg * 1000) / 1000;
}

/** "82.4" (no unit), one decimal, in the user's unit. */
export function formatWeightValue(kg: number, unit: WeightUnit, decimals = 1): string {
  return fromKg(kg, unit).toFixed(decimals);
}

/** "82.4 kg" / "181.7 lb". */
export function formatWeight(kg: number, unit: WeightUnit, decimals = 1): string {
  return `${formatWeightValue(kg, unit, decimals)} ${unit}`;
}

/** "+0.4 kg" / "−1.2 lb" / "±0.0 kg", for changes. */
export function formatWeightChange(kgDelta: number, unit: WeightUnit): string {
  return `${signed(fromKg(kgDelta, unit))} ${unit}`;
}

/**
 * "+0.4" / "−1.2" / "±0.0" (no unit) between two weights that are both on
 * screen. Subtracts the rounded values, so it always matches what's shown:
 * 81.8 after 82.3 is "−0.5", even if the exact difference rounds to 0.4.
 */
export function formatWeightDifference(kg: number, previousKg: number, unit: WeightUnit): string {
  return signed(Number(formatWeightValue(kg, unit)) - Number(formatWeightValue(previousKg, unit)));
}

/**
 * "2.0 kg" still to go, between two weights that are both on screen, so it's subtracted
 * from what they show. For a goal not reached yet: never "0.0", which would read as reached.
 */
export function formatWeightLeft(kg: number, goalKg: number, unit: WeightUnit): string {
  const left = Math.abs(Number(formatWeightValue(goalKg, unit)) - Number(formatWeightValue(kg, unit)));
  return `${Math.max(left, 0.1).toFixed(1)} ${unit}`;
}

function signed(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '±';
  return `${sign}${Math.abs(rounded).toFixed(1)}`;
}

/**
 * Reads what the user typed: accepts "82.5" and "82,5" (comma keyboards).
 * Returns null for anything that isn't a plain positive number.
 */
export function parseWeightInput(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d{1,4}(\.\d{0,3})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** What the database accepts for a lifted weight (workout_sets check constraint). */
export const LIFT_WEIGHT_KG = { max: 1000 } as const;

/** "61.25" / "135" (no unit): up to two decimals, so small plates show and whole numbers stay short. */
export function formatLiftValue(kg: number, unit: WeightUnit): string {
  return String(Math.round(fromKg(kg, unit) * 100) / 100);
}

/** "61.25 kg" / "135 lb". */
export function formatLift(kg: number, unit: WeightUnit): string {
  return `${formatLiftValue(kg, unit)} ${unit}`;
}

/**
 * Like parseWeightInput, but accepts zero (a bodyweight set can have no added
 * weight) and only the two decimals formatLiftValue shows, so 0.001 isn't saved as "0 kg".
 */
export function parseLiftInput(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  return /^\d{1,4}(\.\d{0,2})?$/.test(normalized) ? Number(normalized) : null;
}
