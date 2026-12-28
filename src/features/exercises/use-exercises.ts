import * as React from 'react';
import { exerciseCatalog } from './catalog.generated';
import { mergeExercises } from './exercise-model';
import type { Exercise } from './exercise-model';

const WATCH_SQL = `SELECT id, owner_id, name, body_region, muscle, equipment, kind, archived_at, edited_at, edit_id, 'shared' AS source
  FROM exercises WHERE owner_id IS NULL
  UNION ALL
  SELECT id, NULL AS owner_id, name, body_region, muscle, equipment, kind, archived_at, NULL AS edited_at, NULL AS edit_id, 'personal' AS source
  FROM personal_exercises`;
type Row = Exercise & { source: 'shared' | 'personal' };
type WatchResult = { rows?: { _array: Row[] } };
export type WatchDatabase = { watch(sql: string, params: string[], handler: { onResult: (result: WatchResult) => void; onError: (error: Error) => void }, options: { signal: AbortSignal }): void };
export type ExerciseRead = { owner: string | null; loading: boolean; error: Error | null; rows: Exercise[] };
const loading = (owner: string | null): ExerciseRead => ({ owner, loading: true, error: null, rows: [] });

export function watchExercises(db: WatchDatabase, owner: string | null, report: (read: ExerciseRead) => void): () => void {
  const abort = new AbortController();
  let active = true;
  report(loading(owner));
  try {
    db.watch(WATCH_SQL, [], {
      onResult(result) {
        if (!active) return;
        if (!result.rows || !Array.isArray(result.rows._array)) {
          report({ owner, loading: false, error: new Error('Exercise read returned no data.'), rows: [] });
          return;
        }
        const rows = result.rows._array;
        report({ owner, loading: false, error: null, rows: mergeExercises(exerciseCatalog, rows.filter(row => row.source === 'shared'), rows.filter(row => row.source === 'personal'), owner) });
      },
      onError(error) { if (active) report({ owner, loading: false, error, rows: [] }); },
    }, { signal: abort.signal });
  } catch (error) {
    if (active) report({ owner, loading: false, error: error instanceof Error ? error : new Error('Could not read exercises.'), rows: [] });
  }
  return () => { active = false; abort.abort(); };
}

export function findExercise(rows: readonly Exercise[], owner: string | null, id: string): Exercise | undefined {
  return rows.find(row => row.id === id && (row.origin === 'personal' || row.owner_id === null || row.owner_id === owner));
}

export function useExercises(db: WatchDatabase, owner: string | null) {
  const [state, setState] = React.useState<ExerciseRead>(() => loading(owner));
  const [generation, setGeneration] = React.useState(0);
  React.useEffect(() => watchExercises(db, owner, setState), [db, owner, generation]);
  const read = state.owner === owner ? state : loading(owner);
  const retry = React.useCallback(() => { setState(loading(owner)); setGeneration(value => value + 1); }, [owner]);
  return { ...read, retry, find: (id: string) => findExercise(read.rows, owner, id) };
}
