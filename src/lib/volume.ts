/**
 * Water amounts are stored in millilitres everywhere (database and phone).
 * US fluid ounces exist only on screen, following `profiles.volume_unit`.
 */
export type VolumeUnit = 'ml' | 'fl_oz';

/** Exact, by definition of the US fluid ounce. */
export const ML_PER_FL_OZ = 29.5735295625;

/** What the database accepts for one drink and for the daily goal. */
export const ENTRY_ML = { min: 10, max: 3000 } as const;
export const GOAL_ML = { min: 500, max: 10000 } as const;

/** The two one-tap amounts, in the unit itself. */
export const QUICK_AMOUNTS: Record<VolumeUnit, readonly [number, number]> = { ml: [250, 500], fl_oz: [8, 16] };
/** What the goal form starts with, in the unit itself. */
export const SUGGESTED_GOAL: Record<VolumeUnit, number> = { ml: 2000, fl_oz: 64 };

const LABELS: Record<VolumeUnit, string> = { ml: 'ml', fl_oz: 'fl oz' };
export function volumeLabel(unit: VolumeUnit): string {
  return LABELS[unit];
}

/** The unit to show: the user's choice, or the one that goes with their weight unit. */
export function resolveVolumeUnit(chosen: VolumeUnit | null | undefined, weightUnit: 'kg' | 'lb'): VolumeUnit {
  return chosen ?? (weightUnit === 'lb' ? 'fl_oz' : 'ml');
}

/** The user's unit → ml, rounded so ounces add up and convert back cleanly. */
export function toMl(value: number, unit: VolumeUnit): number {
  return unit === 'ml' ? value : Math.round(value * ML_PER_FL_OZ * 1000) / 1000;
}

export function fromMl(ml: number, unit: VolumeUnit): number {
  return unit === 'ml' ? ml : ml / ML_PER_FL_OZ;
}

/** "1,250" ml or "8.5" fl oz (no unit): whole millilitres, ounces to a tenth without a trailing ".0". */
export function formatVolumeValue(ml: number, unit: VolumeUnit): string {
  return (shownSteps(ml, unit) / STEPS_PER_UNIT[unit]).toLocaleString(undefined, { maximumFractionDigits: 1 });
}

/** Amounts on screen go in steps of 1 ml or 0.1 fl oz. */
const STEPS_PER_UNIT: Record<VolumeUnit, number> = { ml: 1, fl_oz: 10 };
function shownSteps(ml: number, unit: VolumeUnit): number {
  return Math.round(fromMl(ml, unit) * STEPS_PER_UNIT[unit]);
}

/**
 * What's left to the goal, e.g. "670 ml". Taken from the two amounts as they are
 * shown, so the numbers on screen add up. Only for a goal not reached yet: a
 * remainder too small to show counts as one step, never "0 ml".
 */
export function formatVolumeLeft(totalMl: number, goalMl: number, unit: VolumeUnit): string {
  const steps = Math.max(1, shownSteps(goalMl, unit) - shownSteps(totalMl, unit));
  return `${(steps / STEPS_PER_UNIT[unit]).toLocaleString(undefined, { maximumFractionDigits: 1 })} ${LABELS[unit]}`;
}

/** "1,250 ml" / "8.5 fl oz". */
export function formatVolume(ml: number, unit: VolumeUnit): string {
  return `${formatVolumeValue(ml, unit)} ${LABELS[unit]}`;
}

/** An amount as it goes into a text field: no thousands separator, so it can be read back. */
export function editableVolume(ml: number, unit: VolumeUnit): string {
  const value = fromMl(ml, unit);
  return String(unit === 'ml' ? Math.round(value * 10) / 10 : Math.round(value * 100) / 100);
}

/**
 * What the user typed, in ml, or null when it isn't a plain number inside the
 * limits. Accepts "8.5" and "8,5" (comma keyboards).
 */
export function parseVolume(text: string, unit: VolumeUnit, limits: { min: number; max: number }): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d{1,5}(\.\d{0,3})?$/.test(normalized)) return null;
  const ml = toMl(Number(normalized), unit);
  return ml >= limits.min && ml <= limits.max ? ml : null;
}

/** Like `parseVolume`, but text still showing `savedMl` gives exactly that: fields show a rounded amount. */
export function parseEditedVolume(text: string, unit: VolumeUnit, limits: { min: number; max: number }, savedMl: number | null): number | null {
  return savedMl !== null && text === editableVolume(savedMl, unit) ? savedMl : parseVolume(text, unit, limits);
}

/** "between 10 and 3,000 ml", with ounces rounded inwards so both ends are accepted. */
export function limitsLabel(limits: { min: number; max: number }, unit: VolumeUnit): string {
  if (unit === 'ml') return `between ${limits.min.toLocaleString()} and ${limits.max.toLocaleString()} ml`;
  const min = Math.ceil(fromMl(limits.min, unit) * 10) / 10;
  const max = Math.floor(fromMl(limits.max, unit) * 10) / 10;
  return `between ${min.toLocaleString()} and ${max.toLocaleString()} fl oz`;
}
