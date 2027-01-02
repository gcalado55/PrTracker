import type { Exercise } from './exercise-model';
import type { WorkoutRead } from '../workouts/workout-reads';
import { isActual } from '../workouts/progression';

/** GymMane's artwork uses broad groups. Match our exercise definitions to them. */
export function heatGroup(muscle: string | null, region: string | null): string | null {
  if (muscle?.includes('chest')) return muscle;
  if (muscle?.includes('delts')) return 'shoulders';
  if (muscle === 'lats' || muscle === 'upper_back') return 'back';
  const direct: Record<string, string> = {
    biceps: 'biceps', triceps: 'triceps', forearms: 'forearm', abs: 'abdomen',
    obliques: 'obliques', quads: 'quads', calves: 'calves', traps: 'trapezius',
    lower_back: 'lowerback', hamstrings: 'hamstrings', glutes: 'glutes',
  };
  if (muscle) return direct[muscle] ?? null;
  return region === 'chest' || region === 'shoulders' || region === 'back' ? region : null;
}

export function muscleHeat(read: WorkoutRead, exercises: readonly Exercise[], start: Date, end: Date) {
  const definitions = new Map(exercises.map(row => [row.id, row]));
  const counts: Record<string, number> = {};
  function add(id: string, timestamp: string) {
    const time = Date.parse(timestamp.replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1'));
    if (!Number.isFinite(time) || time < start.getTime() || time >= end.getTime()) return;
    const exercise = definitions.get(id);
    const group = exercise && heatGroup(exercise.muscle, exercise.body_region);
    if (group) counts[group] = (counts[group] ?? 0) + 1;
  }
  for (const session of read.sessions) {
    if (session.state !== 'completed') continue;
    for (const item of session.items) for (const slot of item.slots) {
      if (isActual(slot)) add(item.exerciseId, slot.completedAt!);
    }
  }
  for (const slot of read.detached ?? []) add(slot.exerciseId, slot.completedAt);
  const max = Math.max(0, ...Object.values(counts));
  const intensity = Object.fromEntries(Object.entries(counts).map(([key, count]) => [key, count / max]));
  return { counts, intensity };
}

export function heatBounds(now: Date, range: 'week' | 'month') {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === 'week') start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  else start.setDate(start.getDate() - 29);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return { start, end };
}
