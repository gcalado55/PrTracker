import { toCompilableQuery } from '@powersync/drizzle-driver';
import { useQuery } from '@powersync/react';
import { asc, desc, eq } from 'drizzle-orm';
import * as React from 'react';

import { bodyWeights, db } from '@/db';
import { newId } from '@/db/ids';
import { parseTimestamp, toTimestamp } from '@/db/time';
import { useSession } from '@/features/auth/auth-provider';

export type WeighIn = { id: string; measuredAt: Date; weightKg: number };

const DAY = 24 * 60 * 60 * 1000;

/** How many weigh-ins the screen loads; plenty for stats and the recent list. */
const LIMIT = 200;

function average(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

/** Summary numbers for the Progress screen, from newest-first weigh-ins. */
export function summarize(weighIns: WeighIn[], now = new Date()) {
  const ago = (w: WeighIn) => now.getTime() - w.measuredAt.getTime();
  const thisWeek = weighIns.filter((w) => ago(w) < 7 * DAY).map((w) => w.weightKg);
  const lastWeek = weighIns.filter((w) => ago(w) >= 7 * DAY && ago(w) < 14 * DAY).map((w) => w.weightKg);
  const avg7 = average(thisWeek);
  const prevAvg7 = average(lastWeek);
  return {
    latest: weighIns[0] ?? null,
    /** Average of the last 7 days (null when nothing was logged). */
    avg7,
    /** This week's average minus last week's (null unless both weeks have data). */
    weekChange: avg7 !== null && prevAvg7 !== null ? avg7 - prevAvg7 : null,
  };
}

/** Every weigh-in of the signed-in user, oldest first (for the chart) or newest first (for the list). Local and instant. */
export function useWeighInHistory({ newestFirst = false }: { newestFirst?: boolean } = {}) {
  const userId = useSession().user.id;
  const { data, isLoading } = useQuery(
    toCompilableQuery(
      db
        .select({ id: bodyWeights.id, measured_at: bodyWeights.measured_at, weight_kg: bodyWeights.weight_kg })
        .from(bodyWeights)
        .where(eq(bodyWeights.user_id, userId))
        .orderBy(newestFirst ? desc(bodyWeights.measured_at) : asc(bodyWeights.measured_at))
    )
  );
  const weighIns = React.useMemo<WeighIn[]>(
    () => data.map((r) => ({ id: r.id, measuredAt: parseTimestamp(r.measured_at), weightKg: r.weight_kg })),
    [data]
  );
  return { weighIns, isLoading };
}

/** The signed-in user's weigh-ins, newest first, plus add / delete. All local and instant. */
export function useWeighIns() {
  const userId = useSession().user.id;
  const { data, isLoading } = useQuery(
    toCompilableQuery(
      db
        .select({ id: bodyWeights.id, measured_at: bodyWeights.measured_at, weight_kg: bodyWeights.weight_kg })
        .from(bodyWeights)
        .where(eq(bodyWeights.user_id, userId))
        .orderBy(desc(bodyWeights.measured_at))
        .limit(LIMIT)
    )
  );

  const weighIns = React.useMemo<WeighIn[]>(
    () => data.map((r) => ({ id: r.id, measuredAt: parseTimestamp(r.measured_at), weightKg: r.weight_kg })),
    [data]
  );

  const add = React.useCallback(
    async (weightKg: number, measuredAt = new Date()) => {
      await db.insert(bodyWeights).values({
        id: newId(),
        user_id: userId,
        measured_at: toTimestamp(measuredAt),
        weight_kg: weightKg,
      });
    },
    [userId]
  );

  return { weighIns, isLoading, add, remove: removeWeighIn };
}

/** Deletes one weigh-in (locally; it syncs). */
export async function removeWeighIn(id: string) {
  await db.delete(bodyWeights).where(eq(bodyWeights.id, id));
}
