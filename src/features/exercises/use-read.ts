import { useQuery } from '@powersync/react';
import * as React from 'react';

/** Where a read stands. Empty data only means "nothing there" when `status` is 'ready'. */
export type ReadStatus = { status: 'loading' | 'ready' | 'failed'; retry: () => void };

const NONE: never[] = [];

/**
 * A watched query on the on-device database, with loading, failure and retry.
 * `data` is empty until the rows belong to the current parameters, so one
 * exercise never shows another's sets.
 */
export function useRead<T>(sql: string, parameters: string[]): ReadStatus & { data: T[] } {
  // PowerSync gives watched queries no `refresh`. Changing the SQL text makes it run again.
  const [attempt, setAttempt] = React.useState(0);
  const { data, isLoading, error, fetchReason } = useQuery<T>(attempt ? `${sql} -- retry ${attempt}` : sql, parameters);
  const status = isLoading || fetchReason === 'settings-changed' ? 'loading' : error ? 'failed' : 'ready';
  const retry = React.useCallback(() => setAttempt((n) => n + 1), []);
  return { data: status === 'ready' ? data : NONE, status, retry };
}
