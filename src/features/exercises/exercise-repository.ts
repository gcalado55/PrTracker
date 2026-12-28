import { validateExercise } from './exercise-model';
import type { Exercise, ExerciseDraft } from './exercise-model';
import { exerciseCatalog } from './catalog.generated';

// Kept for the legacy migration reader until transport cutover.
export type Change = Exercise & { owner_id: string; edited_at: string; edit_id: string; status: 'pending' | 'failed' | 'acknowledged'; failure: 'network' | 'rejected' | null };
export type Transaction = {
  getOptional<T>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<unknown>;
};
export type Store = { writeTransaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> };
export type RepositoryOptions = { store: Store; owner?: () => string | null; newId: () => string; now: () => Date; onCommit?: () => void };

const official = new Set<string>(exerciseCatalog.map(row => row.id));
const SELECT_PERSONAL = 'SELECT id, name, body_region, muscle, equipment, kind, archived_at FROM personal_exercises WHERE id = ?';

export function createExerciseRepository(options: RepositoryOptions) {
  async function save(owner: string | null, operation: 'create' | 'edit' | 'archive' | 'restore', input?: ExerciseDraft, exerciseId?: string): Promise<Exercise> {
    if ((operation === 'create' || operation === 'edit') && !input) throw new Error('Exercise values are required.');
    const draft = input ? validateExercise(input) : undefined;
    const result = await options.store.writeTransaction(async tx => {
      const id = operation === 'create' ? options.newId() : exerciseId;
      if (!id) throw new Error('Exercise ID is required.');
      const existing = await tx.getOptional<Exercise>(SELECT_PERSONAL, [id]);
      const shared = official.has(id) || !!await tx.getOptional('SELECT id FROM exercises WHERE id = ? AND owner_id IS NULL', [id]);
      const replica = operation === 'create' ? await tx.getOptional('SELECT id FROM exercises WHERE id = ?', [id]) : null;
      if (operation === 'create' && (existing || shared || replica)) throw new Error('Exercise already exists.');
      if (operation !== 'create' && (!existing || shared)) throw new Error('Exercise is not a personal definition.');
      if (operation === 'edit' && draft!.kind !== existing!.kind) {
        const lock = await tx.getOptional('SELECT id FROM exercise_kind_locks WHERE id = ?', [id]);
        const localSet = await tx.getOptional('SELECT id FROM personal_exercise_sets WHERE exercise_id = ? LIMIT 1', [id]);
        const cachedSet = await tx.getOptional('SELECT id FROM workout_sets WHERE exercise_id = ? LIMIT 1', [id]);
        if (lock || localSet || cachedSet) throw new Error('Exercise type cannot change while history exists or is unresolved.');
      }
      const fields = draft ?? existing!;
      const archived_at = operation === 'archive' ? options.now().toISOString() : operation === 'restore' ? null : existing?.archived_at ?? null;
      if (operation === 'create') {
        await tx.execute('INSERT INTO personal_exercises (id, name, body_region, muscle, equipment, kind, archived_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [id, fields.name, fields.body_region, fields.muscle, fields.equipment, fields.kind, archived_at]);
      } else {
        await tx.execute('UPDATE personal_exercises SET name = ?, body_region = ?, muscle = ?, equipment = ?, kind = ?, archived_at = ? WHERE id = ?', [fields.name, fields.body_region, fields.muscle, fields.equipment, fields.kind, archived_at, id]);
      }
      return { id, owner_id: owner, origin: 'personal' as const, name: fields.name, body_region: fields.body_region, muscle: fields.muscle, equipment: fields.equipment, kind: fields.kind, archived_at };
    });
    options.onCommit?.();
    return result;
  }
  return { save };
}
