/**
 * How progress reads: values, changes, chart scales and the summary for screen
 * readers. Pure, so scripts/test-exercises.mts can test it.
 */
import type { ScaleOptions } from '@/components/chart-scale';
import { distanceUnitFor, formatDistanceValue, fromMeters } from '@/lib/distance';
import { formatDuration } from '@/lib/duration';
import { formatLiftValue, formatWeightValue, fromKg, type WeightUnit } from '@/lib/units';

import type { Measure, ProgressPoint, Range } from './exercise-model';

export const MEASURE_LABELS: Record<Measure, string> = {
  heaviest: 'Heaviest set',
  'one-rep-max': 'Estimated one-rep max',
  'most-reps': 'Most reps',
  'longest-time': 'Longest time',
  'longest-distance': 'Longest distance',
};

const IN_RANGE: Record<Range, string> = { month: 'in the last month', year: 'in the last year', all: 'of all time' };

/** A value without its unit, and the unit to show beside it (none for times). */
export function measureParts(measure: Measure, value: number, unit: WeightUnit): { text: string; suffix: string } {
  switch (measure) {
    case 'heaviest':
      return { text: formatLiftValue(value, unit), suffix: unit };
    case 'one-rep-max':
      return { text: formatWeightValue(value, unit), suffix: unit };
    case 'most-reps':
      return { text: String(value), suffix: value === 1 ? 'rep' : 'reps' };
    case 'longest-time':
      return { text: formatDuration(value), suffix: '' };
    case 'longest-distance':
      return { text: formatDistanceValue(value, distanceUnitFor(unit)), suffix: distanceUnitFor(unit) };
  }
}

export function measureText(measure: Measure, value: number, unit: WeightUnit): string {
  const { text, suffix } = measureParts(measure, value, unit);
  return suffix ? `${text} ${suffix}` : text;
}

/** "+10", "−2", "±0:00". Subtracts what's on screen, so it always matches the two values shown. */
export function changeNumber(measure: Measure, from: number, to: number, unit: WeightUnit): string {
  const shown = (value: number) => (measure === 'longest-time' ? Math.round(value) : Number(measureParts(measure, value, unit).text));
  const change = Math.round((shown(to) - shown(from)) * 1000) / 1000;
  const sign = change > 0 ? '+' : change < 0 ? '−' : '±';
  const size = Math.abs(change);
  return `${sign}${measure === 'longest-time' ? formatDuration(size) : size}`;
}

/** "+10 kg", "−2 reps", "±0 kg". */
export function changeText(measure: Measure, from: number, to: number, unit: WeightUnit): string {
  const change = changeNumber(measure, from, to, unit);
  if (measure === 'longest-time') return change;
  const suffix = measure === 'most-reps' ? (change.slice(1) === '1' ? 'rep' : 'reps') : measureParts(measure, to, unit).suffix;
  return `${change} ${suffix}`;
}

/** The value as the chart draws it: in the user's unit. */
export function chartValue(measure: Measure, value: number, unit: WeightUnit): number {
  if (measure === 'heaviest' || measure === 'one-rep-max') return fromKg(value, unit);
  return measure === 'longest-distance' ? fromMeters(value, distanceUnitFor(unit)) : value;
}

/** Round numbers of seconds, minutes and hours. */
const TIME_STEPS = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14_400, 21_600];

export function chartScaleFor(measure: Measure, values: readonly number[]): ScaleOptions {
  const max = Math.max(0, ...values);
  switch (measure) {
    case 'heaviest':
    case 'one-rep-max':
      return { floor: 0, minPad: 1 };
    case 'most-reps':
      return { floor: 0, minPad: 1, steps: [1, 2, 5, 10, 20, 50, 100, 200, 500] };
    case 'longest-time':
      return { floor: 0, minPad: Math.max(5, max * 0.05), steps: TIME_STEPS };
    case 'longest-distance':
      return { floor: 0, minPad: Math.max(0.01, max * 0.05) };
  }
}

export function tickText(measure: Measure, value: number): string {
  return measure === 'longest-time' ? formatDuration(value) : String(value);
}

/** The chart in words. `points` are the range's, oldest first, at least one. */
export function chartSummary(measure: Measure, range: Range, points: readonly ProgressPoint[], unit: WeightUnit, formatDay: (date: Date) => string): string {
  const say = (p: ProgressPoint) => `${measureText(measure, p.value, unit)} on ${formatDay(p.date)}`;
  const first = points[0];
  const last = points[points.length - 1];
  const highest = points.reduce((best, p) => (p.value > best.value ? p : best), first);
  const count = points.length === 1 ? '1 session' : `${points.length} sessions`;
  return [
    `${MEASURE_LABELS[measure]}, ${count} ${IN_RANGE[range]}.`,
    points.length > 1 ? `From ${say(first)} to ${say(last)}. Highest ${say(highest)}.` : `${say(first)}.`,
  ].join(' ');
}
