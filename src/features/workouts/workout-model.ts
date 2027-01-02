/** A guest is a distinct local namespace, never an unspecified account. */
export type WorkoutScope = { kind: 'guest' } | { kind: 'account'; ownerId: string };
export type ExerciseOrigin = 'shared' | 'personal';
export type WorkoutTarget = { setCount: number; minReps: number; maxReps: number; targetKg: number | null };
export type WorkoutItem = WorkoutTarget & { id: string; exerciseId: string; origin: ExerciseOrigin; name: string; kind: 'weight_reps' };
export type WorkoutTemplate = { id: string; name: string; revision: number; items: WorkoutItem[] };
export type SetActual = { reps: number; weightKg: number };
export type WorkoutSlot = { id: string; actual: SetActual | null };
export type SessionState = 'active' | 'paused' | 'suspended' | 'completed';

export function scopeKey(scope: WorkoutScope): string {
  if (scope.kind === 'guest') return 'guest';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(scope.ownerId)) throw new Error('A verified account ID is required.');
  return `account:${scope.ownerId.toLowerCase()}`;
}
export function validateWorkoutName(value: string): string {
  const name = value.trim();
  if (Array.from(name).length < 1 || Array.from(name).length > 80) throw new Error('Enter a name of 1–80 characters.');
  return name;
}
function integer(value: number, min: number, max: number, label: string): void {
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`${label} must be a whole number from ${min} to ${max}.`);
}
export function validateTarget(target: WorkoutTarget): WorkoutTarget {
  integer(target.setCount, 1, 20, 'Sets');
  integer(target.minReps, 1, 100, 'Minimum repetitions');
  integer(target.maxReps, 1, 100, 'Maximum repetitions');
  if (target.minReps > target.maxReps) throw new Error('Minimum repetitions must not exceed maximum repetitions.');
  if (target.targetKg !== null) validateCanonicalWeight(target.targetKg);
  return target;
}
export function validateCanonicalWeight(kg: number): number {
  if (!Number.isFinite(kg) || kg < 0 || kg > 1000 || Math.abs(kg * 1000 - Math.round(kg * 1000)) > 1e-7) throw new Error('Weight must be between 0 and 1,000 kg, to gram precision.');
  return kg;
}
export function validateActual(actual: SetActual): SetActual {
  integer(actual.reps, 1, 1000, 'Repetitions');
  validateCanonicalWeight(actual.weightKg);
  return actual;
}
export function validateTemplate(name: string, items: readonly WorkoutItem[]): string {
  const trimmed = validateWorkoutName(name);
  if (!items.length) throw new Error('Add at least one exercise.');
  for (const item of items) {
    if (item.kind !== 'weight_reps') throw new Error('Only weight and repetitions exercises can be recorded.');
    validateTarget(item);
  }
  return trimmed;
}
