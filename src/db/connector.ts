import {
  UpdateType,
  type Authenticator,
  type CrudEntry,
  type MutationUploader,
} from '@powersync/common';

import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

type TableName = keyof Database['public']['Tables'];

/** The PowerSync Service URL; unset means the app runs local-only (no sync). */
export const POWERSYNC_URL = process.env.EXPO_PUBLIC_POWERSYNC_URL || null;

/**
 * Download side: PowerSync accepts the user's Supabase access token as-is
 * (it checks the signature against Supabase's public keys).
 */
export function createAuthenticator(): Authenticator {
  let forceRefresh = false;
  return {
    async resolveCredentials() {
      const { data, error } = forceRefresh
        ? await supabase.auth.refreshSession()
        : await supabase.auth.getSession(); // refreshes on its own when expired
      forceRefresh = false;
      if (error) throw error;
      if (!data.session) throw new Error('Not signed in');
      return data.session.access_token;
    },
    invalidateCredentials() {
      forceRefresh = true;
    },
  };
}

/**
 * Errors that will never succeed on retry (bad data, constraint or permission
 * violations). Retrying them would block every later change in the queue, so
 * the change is dropped and logged instead.
 * https://www.postgresql.org/docs/current/errcodes-appendix.html
 */
const FATAL_POSTGRES_CODES = [/^22...$/, /^23...$/, /^42501$/];

/** SQLite has no booleans: these arrive as 0/1 and go to Postgres as true/false. */
const BOOLEAN_COLUMNS: Partial<Record<TableName, string[]>> = {
  profiles: ['is_trainer'],
  workout_sets: ['is_warmup'],
};

function toServerRow(op: CrudEntry): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(op.opData ?? {})) {
    // On insert, leave empty columns out so Postgres defaults apply (created_at, ...).
    if (op.op === UpdateType.PUT && value === null) continue;
    row[key] = value;
  }
  for (const column of BOOLEAN_COLUMNS[op.table as TableName] ?? []) {
    if (typeof row[column] === 'number') row[column] = row[column] === 1;
  }
  return row;
}

async function applyOperation(op: CrudEntry) {
  const table = supabase.from(op.table as TableName);
  const row = toServerRow(op) as never;
  switch (op.op) {
    case UpdateType.PUT:
      return table.upsert({ ...(row as object), id: op.id } as never);
    case UpdateType.PATCH:
      return table.update(row).eq('id', op.id);
    case UpdateType.DELETE:
      return table.delete().eq('id', op.id);
  }
}

/**
 * Upload side: local changes are sent to Supabase with the user's session,
 * so the same security rules (RLS) apply as for any other request.
 * One local transaction at a time, in order.
 */
export const uploadChanges: MutationUploader = async ({ database }) => {
  for (;;) {
    const transaction = await database.getNextCrudTransaction();
    if (!transaction) return;

    for (const op of transaction.crud) {
      const result = await applyOperation(op);
      if (!result?.error) continue;

      const code = result.error.code ?? '';
      if (FATAL_POSTGRES_CODES.some((re) => re.test(code))) {
        console.error('[sync] Dropping a change the server rejected', {
          table: op.table,
          op: op.op,
          id: op.id,
          code,
          message: result.error.message,
        });
        continue;
      }
      // Network or server trouble: throw so PowerSync retries this transaction later.
      throw result.error;
    }
    await transaction.complete();
  }
};
