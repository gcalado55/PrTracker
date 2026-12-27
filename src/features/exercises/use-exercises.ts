import * as React from 'react';

import { powersync } from '@/db/database';
import { newId } from '@/db/ids';
import { useSession } from '@/features/auth/auth-provider';

import { createExerciseActions } from './exercise-actions';
import { recentExercises } from './exercise-model';
import { EXERCISES_SQL, type ExerciseRow, RECENT_SQL, toExercise } from './exercise-queries';
import { useRead } from './use-read';

/** The library: shared exercises and the user's own. Archived ones are kept apart. Local and instant. */
export function useExercises() {
  const userId = useSession().user.id;
  const { data, status, retry } = useRead<ExerciseRow>(EXERCISES_SQL, [userId]);
  const all = React.useMemo(() => data.map(toExercise), [data]);
  const active = React.useMemo(() => all.filter((e) => !e.isArchived), [all]);
  const archived = React.useMemo(() => all.filter((e) => e.isArchived), [all]);
  return { all, active, archived, status, retry };
}

/**
 * One exercise, archived or not; null when it doesn't exist (or isn't loaded yet: see `status`).
 * A failed or repeated read keeps the one last read, so a screen's form stays and nothing typed is lost.
 */
export function useExercise(id: string) {
  const { all, status, retry } = useExercises();
  const found = all.find((e) => e.id === id) ?? null;
  const [lastRead, setLastRead] = React.useState(found);
  if (found && found !== lastRead) setLastRead(found);
  const exercise = found ?? (status !== 'ready' && lastRead?.id === id ? lastRead : null);
  return { exercise, status, retry };
}

/** The exercises done most recently, out of `active` (from useExercises). */
export function useRecentExercises(active: Parameters<typeof recentExercises>[0]) {
  const userId = useSession().user.id;
  const { data, status, retry } = useRead<{ exercise_id: string }>(RECENT_SQL, [userId]);
  const recent = React.useMemo(() => recentExercises(active, data.map((row) => row.exercise_id)), [active, data]);
  return { recent, status, retry };
}

/** Everything the exercise screens write, for the signed-in user. */
export function useExerciseActions() {
  const userId = useSession().user.id;
  return React.useMemo(() => createExerciseActions({ database: powersync, userId, newId }), [userId]);
}
