/**
 * The lists the Exercises page opens: one per area of the body map, plus the
 * body regions that have no place on it. Pure; tested by scripts/test-body-map.mts.
 */
import type { BodyArea } from './body-map-shapes';
import { type Exercise, labelOf, type Region, REGIONS } from './exercise-model';

export type GroupId = BodyArea | 'full_body' | 'cardio' | 'other';
export type ExerciseGroup = {
  id: GroupId;
  label: string;
  region: Region;
  /** Empty when the region has no muscles to choose from. */
  muscles: readonly string[];
};

/** Chest and Shoulders are one area each, split by muscle inside their list. */
const WHOLE: readonly Region[] = ['chest', 'shoulders', 'full_body', 'cardio', 'other'];

/** Every muscle belongs to exactly one group. */
export const GROUPS: readonly ExerciseGroup[] = REGIONS.flatMap(({ id, label, muscles }): ExerciseGroup[] =>
  WHOLE.includes(id)
    ? [{ id: id as GroupId, label, region: id, muscles }]
    : muscles.map((muscle) => ({ id: muscle as GroupId, label: labelOf(muscle), region: id, muscles: [muscle] }))
);

/** The group in a link, or null when there's no such group. */
export function groupOf(id: string | undefined): ExerciseGroup | null {
  return GROUPS.find((g) => g.id === id) ?? null;
}

/** Whether the shared exercises have reached this phone. Until they do, an empty list or search says nothing about the library. */
export function hasLibrary(active: readonly Exercise[]): boolean {
  return active.some((e) => !e.isOwn);
}

export type GroupSection = { id: string; title: string | null; exercises: Exercise[] };

/**
 * A group's exercises, A–Z. Headings appear only where they tell parts of the list
 * apart. The person's own exercises of the region without a muscle come last.
 */
export function exercisesIn({ region, muscles }: ExerciseGroup, active: readonly Exercise[]): GroupSection[] {
  const here = active.filter((e) => e.region === region).sort((a, b) => a.name.localeCompare(b.name));
  if (!muscles.length) return here.length ? [{ id: region, title: null, exercises: here }] : [];
  return [
    ...muscles.map((muscle) => ({
      id: muscle,
      title: muscles.length > 1 ? labelOf(muscle) : null,
      exercises: here.filter((e) => e.muscle === muscle),
    })),
    { id: 'none', title: 'No main muscle', exercises: here.filter((e) => !e.muscle) },
  ].filter((section) => section.exercises.length > 0);
}

/** How many exercises the group's list shows. */
export function countIn(group: ExerciseGroup, active: readonly Exercise[]): number {
  return exercisesIn(group, active).reduce((sum, section) => sum + section.exercises.length, 0);
}

/** What Add exercise starts with when it's opened from a list. A muscle is only chosen when it's the list's only one. */
export function choiceFor({ region, muscles }: ExerciseGroup): { region: Region; muscle?: string } {
  return muscles.length === 1 ? { region, muscle: muscles[0] } : { region };
}

/** The region and muscle in a link, or nothing when they don't exist or don't belong together. */
export function startingChoice(region?: string, muscle?: string): { region?: Region; muscle?: string } {
  const found = REGIONS.find((r) => r.id === region);
  if (!found) return {};
  if (!muscle) return { region: found.id };
  return (found.muscles as readonly string[]).includes(muscle) ? { region: found.id, muscle } : {};
}
