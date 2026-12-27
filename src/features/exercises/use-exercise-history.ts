import * as React from 'react';

import { useSession } from '@/features/auth/auth-provider';

import { toSessions } from './exercise-model';
import { HISTORY_SQL, type HistoryRow, toRecordedSet } from './exercise-queries';
import { useRead } from './use-read';

/** Every completed set of one exercise, whichever plan it came from, and its sessions newest first. */
export function useExerciseHistory(exerciseId: string) {
  const userId = useSession().user.id;
  const { data, status, retry } = useRead<HistoryRow>(HISTORY_SQL, [userId, exerciseId]);
  const sets = React.useMemo(() => data.map(toRecordedSet), [data]);
  const sessions = React.useMemo(() => toSessions(sets), [sets]);
  return { sets, sessions, status, retry };
}
