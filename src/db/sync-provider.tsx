import AsyncStorage from '@react-native-async-storage/async-storage';
import { PowerSyncContext } from '@powersync/react';
import * as React from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { getCurrentAuthOwner, useAuth } from '@/features/auth/auth-provider';
import { LOCAL_PREVIEW, PREVIEW_USER_ID } from '@/lib/preview';
import { supabase } from '@/lib/supabase';

import { POWERSYNC_URL, PRIVACY_COMPATIBLE_SYNC, createAuthenticator, uploadChanges } from './connector';
import { powersync } from './database';
import { createOwnerTransitions, purgeOwnerChanges } from './exercise-sync';
import { migrateExerciseDefinitions, preserveExerciseData } from './exercise-migration';
import type { MigrationStore } from './exercise-migration';

const OWNER_KEY = LOCAL_PREVIEW ? 'prtracker.preview-db-owner' : 'prtracker.local-db-owner';
let recoveryWarning = false;
const transitions = createOwnerTransitions({
  readOwner: () => AsyncStorage.getItem(OWNER_KEY),
  async prepare(existing, owner, current) {
    await powersync.disconnect();
    const queue: { transactionId: number | null; operations: unknown[] }[] = [];
    for await (const transaction of powersync.getCrudTransactions()) {
      queue.push({ transactionId: transaction.transactionId ?? null, operations: transaction.crud.map(op => op.toJSON()) });
    }
    const store = powersync as unknown as MigrationStore;
    await preserveExerciseData(store, existing, queue);
    if (!current()) return;
    if (owner) {
      const session = LOCAL_PREVIEW ? null : await supabase.auth.getSession();
      if (session?.error) throw session.error;
      const verified = LOCAL_PREVIEW ? owner : session?.data.session?.user.id;
      if (!current()) return;
      if (verified !== owner || getCurrentAuthOwner() !== owner) throw new Error('Account changed during initialization.');
      if (existing === owner) {
        const result = await migrateExerciseDefinitions(store, owner, existing, () => current() && getCurrentAuthOwner() === owner);
        recoveryWarning = result.unresolved > 0;
      }
    }
    if (!current()) return;
    // Never attach a previous owner's queued transactions to a new account.
    if (existing && existing !== owner && queue.length) throw new Error('Pending local changes require recovery before switching accounts.');
  },
  clear: () => powersync.disconnectAndClear({ clearLocal: false }),
  writeOwner: owner => owner ? AsyncStorage.setItem(OWNER_KEY, owner) : AsyncStorage.removeItem(OWNER_KEY),
  async initialize(owner, current) {
    const session = LOCAL_PREVIEW ? null : await supabase.auth.getSession();
    if (session?.error) throw session.error;
    if (!current() || getCurrentAuthOwner() !== owner || (!LOCAL_PREVIEW && session?.data.session?.user.id !== owner)) throw new Error('Account changed during initialization.');
    const result = await migrateExerciseDefinitions(powersync as unknown as MigrationStore, owner, owner, () => current() && getCurrentAuthOwner() === owner);
    recoveryWarning = result.unresolved > 0;
    const unverified = await powersync.getOptional<{ n: number }>("SELECT count(*) AS n FROM exercise_recovery WHERE source = 'exercise' AND (owner_id IS NULL OR owner_id <> ? OR database_owner IS NULL OR database_owner <> ?)", [owner, owner]);
    recoveryWarning ||= (unverified?.n ?? 0) > 0;
    if (!current() || getCurrentAuthOwner() !== owner) throw new Error('Account changed during initialization.');
    if (LOCAL_PREVIEW) {
      await powersync.execute('INSERT OR IGNORE INTO profiles (id, unit_pref, is_trainer) VALUES (?, ?, ?)', [PREVIEW_USER_ID, 'kg', 0]);
    } else if (POWERSYNC_URL && PRIVACY_COMPATIBLE_SYNC) {
      await powersync.connect({ powerSyncEndpoint: POWERSYNC_URL, authenticator: createAuthenticator(), upload: uploadChanges });
    } else if (POWERSYNC_URL) {
      // The existing endpoint may still download personal data. Connecting must
      // wait for a separately coordinated, verified compatible stream rollout.
      console.warn('[sync] Connection paused until a compatible privacy configuration is available.');
    } else {
      console.warn('[sync] EXPO_PUBLIC_POWERSYNC_URL is not set: data stays on this device.');
    }
  },
});

/** Called after confirmed server deletion; other accounts' queued changes remain. */
export async function deleteLocalOwner(owner: string) {
  await transitions.exclusive(async () => {
    await powersync.disconnect();
    // A mixed pending transaction cannot be safely classified here yet.
    // Keep it intact and retain the pending-deletion marker for retry.
    if (await powersync.getNextCrudTransaction()) {
      throw new Error('Pending local changes require recovery before account cleanup.');
    }
    await powersync.writeTransaction(async tx => {
      await tx.execute('INSERT OR IGNORE INTO exercise_deleted_owners (id) VALUES (?)', [owner]);
      await purgeOwnerChanges(tx, owner);
    });
  });
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const owner = auth.status === 'signed-in' ? auth.session.user.id : null;
  const [generation, setGeneration] = React.useState(0);
  const [initialization, setInitialization] = React.useState<{ key: string; error: Error | null } | null>(null);
  const key = `${owner}:${generation}`;

  React.useEffect(() => {
    if (!owner) return;
    let mounted = true;
    transitions.transition(owner).then(applied => {
      if (mounted && applied) setInitialization({ key, error: null });
    }).catch(problem => {
      if (mounted) setInitialization({ key, error: problem instanceof Error ? problem : new Error('Could not initialize local data.') });
    });
    return () => {
      mounted = false;
      void transitions.transition(null).catch(problem => console.error('[sync] Could not clear local cache', problem));
    };
  }, [owner, generation, key]);

  if (!owner || initialization?.key !== key || initialization.error) {
    return <View className="bg-background flex-1 items-center justify-center gap-4 px-8">
      {initialization?.key === key && initialization.error ? <><Text accessibilityRole="alert">Could not open local data. Please try again.</Text><Button onPress={() => setGeneration(value => value + 1)}><Text>Try again</Text></Button></> : <><ActivityIndicator /><Text>Opening your data…</Text></>}
    </View>;
  }
  return <PowerSyncContext.Provider value={powersync}>
    {recoveryWarning ? <Text accessibilityRole="alert">Some older exercise data could not be migrated. It remains on this device. Data available only in the cloud cannot be recovered automatically.</Text> : null}
    {children}
  </PowerSyncContext.Provider>;
}
