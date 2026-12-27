import type { WeightUnit } from './units';

/**
 * Distances are stored in meters everywhere. On screen they follow the user's
 * weight unit: kilometers with kg, miles with lb.
 */
export type DistanceUnit = 'km' | 'mi';

/** Exact, by definition of the international mile. */
const METERS: Record<DistanceUnit, number> = { km: 1000, mi: 1609.344 };

/** What the database accepts (workout_sets check constraint). */
export const DISTANCE_M = { max: 1_000_000 } as const;

export function distanceUnitFor(weightUnit: WeightUnit): DistanceUnit {
  return weightUnit === 'kg' ? 'km' : 'mi';
}

export function fromMeters(meters: number, unit: DistanceUnit): number {
  return meters / METERS[unit];
}

/** The user's unit → meters, rounded to millimeters so miles round-trip cleanly. */
export function toMeters(value: number, unit: DistanceUnit): number {
  return Math.round(value * METERS[unit] * 1000) / 1000;
}

/** "5" / "0.04" (no unit): up to three decimals, enough for a 40 m carry in miles. */
export function formatDistanceValue(meters: number, unit: DistanceUnit): string {
  return String(Math.round(fromMeters(meters, unit) * 1000) / 1000);
}

/** "5 km" / "3.1 mi". */
export function formatDistance(meters: number, unit: DistanceUnit): string {
  return `${formatDistanceValue(meters, unit)} ${unit}`;
}

/** Reads "5.2" and "5,2". Null for anything that isn't a plain number. */
export function parseDistanceInput(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  return /^\d{1,4}(\.\d{0,3})?$/.test(normalized) ? Number(normalized) : null;
}
