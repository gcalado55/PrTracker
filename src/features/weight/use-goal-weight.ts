import { toCompilableQuery } from '@powersync/drizzle-driver';
import { useQuery } from '@powersync/react';
import { eq } from 'drizzle-orm';
import * as React from 'react';

import { db, profiles } from '@/db';
import { useSession } from '@/features/auth/auth-provider';

export type Goal = { goalKg: number; startKg: number };

/**
 * The user's body weight goal (profiles.goal_weight_kg / goal_start_kg), or
 * null when there's none. Saved on the phone and synced like the unit.
 */
export function useGoalWeight() {
  const userId = useSession().user.id;
  const { data, isLoading, error } = useQuery(
    toCompilableQuery(
      db
        .select({ goalKg: profiles.goal_weight_kg, startKg: profiles.goal_start_kg })
        .from(profiles)
        .where(eq(profiles.id, userId))
    )
  );
  const row = data[0];
  const goal: Goal | null = row && row.goalKg !== null && row.startKg !== null ? { goalKg: row.goalKg, startKg: row.startKg } : null;

  const setGoal = React.useCallback(
    async (next: Goal | null) => {
      await db
        .update(profiles)
        .set({ goal_weight_kg: next?.goalKg ?? null, goal_start_kg: next?.startKg ?? null })
        .where(eq(profiles.id, userId));
    },
    [userId]
  );

  /** `ready` is false until the goal is read, or couldn't be. */
  return { goal, ready: !isLoading || !!error, canChange: !!row, setGoal };
}
