import type { CompilableQuery } from '@powersync/common';
import { toCompilableQuery } from '@powersync/drizzle-driver';
import { useQuery } from '@powersync/react';
import { and, asc, eq, gte, lt } from 'drizzle-orm';
import * as React from 'react';
import { AppState } from 'react-native';

import { db, waterEntries, waterGoals } from '@/db';
import { newId } from '@/db/ids';
import { parseTimestamp, toTimestamp } from '@/db/time';
import { useSession } from '@/features/auth/auth-provider';
import { watchCalendarClock } from '@/features/today/today-model';

import { addDays, dayKey, type GoalChange, startOfDay, type WaterEntry } from './water-model';

/** A local read. `ready` is false until these exact rows are here, so nothing shows 0 by mistake. */
export type Read = { ready: boolean; error: boolean; retry: () => void };

/** PowerSync's own default for how often a live read may run again. */
const THROTTLE_MS = 30;

/** A live read of this phone's rows that can be tried again after it failed. */
export function useRead<T>(query: CompilableQuery<T>): Read & { data: T[] } {
  const [attempt, setAttempt] = React.useState(0);
  // Live reads have no `refresh`, and after an error they wait for the next change to the
  // table. A changed option makes them run again at once.
  const { data, isLoading, error, fetchReason } = useQuery(query, [], { throttleMs: THROTTLE_MS + attempt });
  return {
    data,
    // 'settings-changed': the rows still belong to the previous day or period.
    ready: !isLoading && !error && fetchReason !== 'settings-changed',
    error: !!error,
    retry: () => setAttempt((count) => count + 1),
  };
}

/** The current time, updated every minute, at midnight and when the app comes back. */
export function useNow(): Date {
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => watchCalendarClock({
    now: () => new Date(),
    timeout: (callback, delay) => setTimeout(callback, delay),
    clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    interval: (callback, delay) => setInterval(callback, delay),
    clearInterval: (handle) => clearInterval(handle as ReturnType<typeof setInterval>),
    onForeground: (callback) => {
      const listener = AppState.addEventListener('change', (state) => { if (state === 'active') callback(); });
      return () => listener.remove();
    },
  }, setNow), []);
  return now;
}

/** The user's drinks from `start` up to `end` (local midnights). */
export function useWaterEntries(start: Date, end: Date): Read & { entries: WaterEntry[] } {
  const userId = useSession().user.id;
  const from = start.getTime();
  const to = end.getTime();
  // Phone and server timestamps have different text forms and compare wrongly at exactly
  // midnight, so read a day more on both sides and filter on the parsed times.
  const { data, ready, error, retry } = useRead(toCompilableQuery(
    db
      .select({ id: waterEntries.id, drunk_at: waterEntries.drunk_at, amount_ml: waterEntries.amount_ml })
      .from(waterEntries)
      .where(and(
        eq(waterEntries.user_id, userId),
        gte(waterEntries.drunk_at, toTimestamp(addDays(start, -1))),
        lt(waterEntries.drunk_at, toTimestamp(addDays(end, 1)))
      ))
  ));
  const entries = React.useMemo(
    () => data
      .map((row) => ({ id: row.id, at: parseTimestamp(row.drunk_at), ml: row.amount_ml }))
      .filter(({ at }) => at.getTime() >= from && at.getTime() < to),
    [data, from, to]
  );
  return { ready, error, retry, entries };
}

/** Every goal change the user made. */
export function useWaterGoals(): Read & { goals: GoalChange[] } {
  const userId = useSession().user.id;
  const { data, ready, error, retry } = useRead(toCompilableQuery(
    db
      .select({ id: waterGoals.id, effective_on: waterGoals.effective_on, goal_ml: waterGoals.goal_ml, set_at: waterGoals.set_at })
      .from(waterGoals)
      .where(eq(waterGoals.user_id, userId))
  ));
  const goals = React.useMemo(
    () => data.map((row) => ({ id: row.id, effectiveOn: row.effective_on, ml: row.goal_ml, setAt: parseTimestamp(row.set_at) })),
    [data]
  );
  return { ready, error, retry, goals };
}

/** When the user logged their first drink, or null. */
export function useFirstEntry(): Read & { first: Date | null } {
  const userId = useSession().user.id;
  const { data, ready, error, retry } = useRead(toCompilableQuery(
    db
      .select({ drunk_at: waterEntries.drunk_at })
      .from(waterEntries)
      .where(eq(waterEntries.user_id, userId))
      .orderBy(asc(waterEntries.drunk_at))
      .limit(1)
  ));
  const at = data[0]?.drunk_at;
  const first = React.useMemo(() => (at ? parseTimestamp(at) : null), [at]);
  return { ready, error, retry, first };
}

/** Changes, saved on the phone at once and synced later. They throw when the phone can't save. */
export function useWaterActions() {
  const userId = useSession().user.id;
  return React.useMemo(() => ({
    /** Returns the new drink's id, so it can be undone. */
    async add(ml: number, at = new Date()): Promise<string> {
      const id = newId();
      await db.insert(waterEntries).values({ id, user_id: userId, drunk_at: toTimestamp(at), amount_ml: ml });
      return id;
    },
    /** Today's total straight from the database: what's on screen can be a moment behind. */
    async totalToday(): Promise<number> {
      const today = startOfDay(new Date());
      const rows = await db.select({ drunk_at: waterEntries.drunk_at, ml: waterEntries.amount_ml }).from(waterEntries)
        .where(and(eq(waterEntries.user_id, userId), gte(waterEntries.drunk_at, toTimestamp(addDays(today, -1)))));
      return rows.reduce((sum, row) => (dayKey(parseTimestamp(row.drunk_at)) === dayKey(today) ? sum + row.ml : sum), 0);
    },
    async update(id: string, ml: number, at: Date) {
      await db.update(waterEntries).set({ amount_ml: ml, drunk_at: toTimestamp(at) }).where(eq(waterEntries.id, id));
    },
    async remove(id: string) {
      await db.delete(waterEntries).where(eq(waterEntries.id, id));
    },
    /** From today on; earlier days keep the goal they had. Null removes it. */
    async setGoal(ml: number | null) {
      const now = new Date();
      await db.insert(waterGoals).values({
        id: newId(), user_id: userId, effective_on: dayKey(now), goal_ml: ml, set_at: toTimestamp(now),
      });
    },
  }), [userId]);
}
