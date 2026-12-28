export const musclesByRegion = {
  chest: ['upper_chest', 'mid_chest', 'lower_chest'],
  back: ['lats', 'upper_back', 'traps', 'lower_back'],
  shoulders: ['front_delts', 'side_delts', 'rear_delts'],
  arms: ['biceps', 'triceps', 'forearms'],
  core: ['abs', 'obliques'],
  legs: ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors'],
  full_body: [], cardio: [], other: [],
} as const;
export const regions = Object.keys(musclesByRegion);
export const muscles = Object.values(musclesByRegion).flat() as readonly string[];
export const equipmentChoices = ['barbell', 'dumbbell', 'machine', 'cable', 'kettlebell', 'bodyweight', 'band', 'other'] as const;
export const kindChoices = ['weight_reps', 'bodyweight', 'time', 'distance'] as const;

export type Exercise = {
  id: string; owner_id: string | null; name: string; body_region: string | null;
  origin?: 'shared' | 'personal';
  muscle: string | null; equipment: string | null; kind: string | null;
  archived_at: string | null; edited_at?: string | null; edit_id?: string | null;
  status?: 'pending' | 'failed' | 'acknowledged';
};
export type ExerciseDraft = Pick<Exercise, 'name' | 'body_region' | 'muscle' | 'equipment' | 'kind'>;
export type ExerciseFilters = { search: string; muscle: string | null; equipment: string | null; archived: boolean };

export function validateExercise(input: ExerciseDraft): ExerciseDraft {
  const name = input.name.trim();
  if (Array.from(name).length < 1 || Array.from(name).length > 80) throw new Error('Name must contain 1–80 characters.');
  if (input.body_region !== null && !regions.includes(input.body_region)) throw new Error('Invalid body region.');
  if (input.equipment !== null && !(equipmentChoices as readonly string[]).includes(input.equipment)) throw new Error('Invalid equipment.');
  if (input.kind !== null && !(kindChoices as readonly string[]).includes(input.kind)) throw new Error('Invalid kind.');
  if (input.muscle !== null && (!input.body_region || !(musclesByRegion[input.body_region as keyof typeof musclesByRegion] as readonly string[]).includes(input.muscle))) throw new Error('Muscle does not match body region.');
  return { name, body_region: input.body_region, muscle: input.muscle, equipment: input.equipment, kind: input.kind };
}

/** PostgreSQL UUID order is byte order; canonical lowercase UUID text has the same order. */
export function compareVersion(a: Exercise, b: Exercise): number {
  const instant = (value?: string | null) => value ? Date.parse(value.replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1')) : 0;
  const delta = instant(a.edited_at) - instant(b.edited_at);
  if (delta) return delta < 0 ? -1 : 1;
  const left = (a.edit_id ?? '').toLowerCase(), right = (b.edit_id ?? '').toLowerCase();
  return left < right ? -1 : left > right ? 1 : 0;
}

export function mergeExercises(bundle: readonly Exercise[], downloaded: readonly Exercise[], personal: readonly Exercise[], owner: string | null): Exercise[] {
  const rows = new Map<string, Exercise>();
  for (const row of bundle) if (row.owner_id === null) rows.set(row.id, { ...row, origin: 'shared' });
  for (const row of downloaded) if (row.owner_id === null) rows.set(row.id, { ...row, origin: 'shared' });
  for (const row of personal) if (!rows.has(row.id)) rows.set(row.id, { ...row, owner_id: owner, origin: 'personal' });
  return [...rows.values()];
}

export function filterExercises(rows: readonly Exercise[], filters: ExerciseFilters): Exercise[] {
  const search = filters.search.trim().toLocaleLowerCase();
  return rows.filter(row => {
    if (filters.archived ? (row.origin ?? (row.owner_id === null ? 'shared' : 'personal')) === 'shared' || !row.archived_at : !!row.archived_at) return false;
    return (!search || row.name.toLocaleLowerCase().includes(search)) &&
      (!filters.muscle || row.muscle === filters.muscle) &&
      (!filters.equipment || row.equipment === filters.equipment);
  });
}
