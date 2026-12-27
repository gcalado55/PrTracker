/**
 * A set as text: what the form's fields hold, what they mean, and how a set
 * reads in a list. Pure, so scripts/test-exercises.mts can test it.
 */
import { DISTANCE_M, distanceUnitFor, formatDistance, formatDistanceValue, fromMeters, parseDistanceInput, toMeters } from '@/lib/distance';
import { type DurationText, durationText, formatDuration, parseDuration } from '@/lib/duration';
import { formatLift, formatLiftValue, fromKg, LIFT_WEIGHT_KG, parseLiftInput, toKg, type WeightUnit } from '@/lib/units';

import { type ExerciseKind, onlyFieldsOf, type SetField, type SetValues } from './exercise-model';

export type SetText = { weightKg: string; reps: string; distanceM: string; durationSeconds: DurationText };

export function toText(values: SetValues, unit: WeightUnit): SetText {
  return {
    weightKg: values.weightKg === null ? '' : formatLiftValue(values.weightKg, unit),
    reps: values.reps === null ? '' : String(values.reps),
    distanceM: values.distanceM === null ? '' : formatDistanceValue(values.distanceM, distanceUnitFor(unit)),
    durationSeconds: durationText(values.durationSeconds),
  };
}

/** Empty → null, unreadable → NaN, which `setErrors` reports as out of range. */
function read(text: string, parse: (text: string) => number | null): number | null {
  return text.trim() ? parse(text) ?? NaN : null;
}

/**
 * What was typed, in canonical units. A field still showing `base`'s value
 * keeps that exact value: 60 kg shows as 132.28 lb, which would read back as
 * 60.001 kg and quietly change a set nobody edited.
 */
export function fromText(kind: ExerciseKind, text: SetText, isWarmup: boolean, unit: WeightUnit, base: SetValues): SetValues {
  const shown = toText(base, unit);
  const duration = parseDuration(text.durationSeconds);
  const same = (a: DurationText, b: DurationText) => a.hours === b.hours && a.minutes === b.minutes && a.seconds === b.seconds;
  return onlyFieldsOf(kind, {
    weightKg: text.weightKg === shown.weightKg ? base.weightKg
      : read(text.weightKg, (t) => { const value = parseLiftInput(t); return value === null ? null : toKg(value, unit); }),
    reps: read(text.reps, (t) => (/^\d{1,5}$/.test(t.trim()) ? Number(t) : null)),
    distanceM: text.distanceM === shown.distanceM ? base.distanceM
      : read(text.distanceM, (t) => { const value = parseDistanceInput(t); return value === null ? null : toMeters(value, distanceUnitFor(unit)); }),
    durationSeconds: same(text.durationSeconds, shown.durationSeconds) ? base.durationSeconds
      : duration === 'empty' ? null : duration ?? NaN,
    isWarmup,
  });
}

/** How to fix a field. */
export function fieldMessage(field: SetField, problem: 'missing' | 'range', kind: ExerciseKind, unit: WeightUnit): string {
  switch (field) {
    case 'weightKg': {
      const max = `${Math.floor(fromKg(LIFT_WEIGHT_KG.max, unit))} ${unit}`;
      if (kind === 'bodyweight') return `Enter a weight from 0 to ${max} with up to two decimals, or leave it empty.`;
      return problem === 'missing' ? 'Enter a weight.' : `Enter a weight above 0, up to ${max}, with up to two decimals.`;
    }
    case 'reps':
      return problem === 'missing' ? 'Enter the reps.' : 'Enter a whole number of reps from 1 to 1000.';
    case 'distanceM': {
      const distance = distanceUnitFor(unit);
      return problem === 'missing' ? 'Enter a distance.'
        : `Enter a distance above 0, up to ${Math.floor(fromMeters(DISTANCE_M.max, distance))} ${distance}.`;
    }
    case 'durationSeconds':
      return problem === 'missing' ? 'Enter a time.' : 'Enter a time above 0, up to 24 hours, in whole numbers.';
  }
}

/** "60 kg × 10", "12 reps + 5 kg", "1:30", "5 km · 25:00". Planned values can be missing. */
export function setLabel(kind: ExerciseKind, set: SetValues, unit: WeightUnit): string {
  const reps = set.reps === null ? '' : set.reps === 1 ? '1 rep' : `${set.reps} reps`;
  const weight = set.weightKg === null ? '' : formatLift(set.weightKg, unit);
  const time = set.durationSeconds === null ? '' : formatDuration(set.durationSeconds);
  const text = {
    weight_reps: () => (weight && set.reps !== null ? `${weight} × ${set.reps}` : weight || reps),
    bodyweight: () => (set.weightKg ? [reps, weight].filter(Boolean).join(' + ') : reps),
    time: () => time,
    distance: () => [set.distanceM === null ? '' : formatDistance(set.distanceM, distanceUnitFor(unit)), time].filter(Boolean).join(' · '),
  }[kind]();
  return text || 'No values';
}
