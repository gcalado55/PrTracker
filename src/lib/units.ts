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
  const value = fromKg(kgDelta, unit);
  const rounded = Math.round(value * 10) / 10;
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '±';
  return `${sign}${Math.abs(rounded).toFixed(1)} ${unit}`;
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

/** Lift values use up to two displayed decimals; null means no selection. */
export function parseLiftWeight(text: string, unit: WeightUnit, unchangedKg?: number): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  const kg = toKg(value, unit);
  if (!Number.isFinite(value) || kg < 0 || kg > 1000 || value * (unit === 'kg' ? 1 : KG_PER_LB) > 1000) return null;
  if (unchangedKg !== undefined && Number(formatWeightValue(unchangedKg, unit, 2)) === value) return unchangedKg;
  return kg;
}

export function formatLiftWeight(kg: number, unit: WeightUnit): string {
  return formatWeight(kg, unit, 2);
}
