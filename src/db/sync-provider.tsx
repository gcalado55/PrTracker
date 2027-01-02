import AsyncStorage from '@react-native-async-storage/async-storage';
import { PowerSyncContext } from '@powersync/react';
import * as React from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { getCurrentAuthOwner, useAuth } from '@/features/auth/auth-provider';
import { LOCAL_PREVIEW, PREVIEW_USER_ID } from '@/lib/preview';
import { createWorkoutScopeTransitions, purgeWorkoutScope } from '@/features/workouts/workout-scope';
import { readWorkouts } from '@/features/workouts/workout-reads';
import { supabase } from '@/lib/supabase';

import { POWERSYNC_URL, PRIVACY_COMPATIBLE_SYNC, WORKOUTS_COMPATIBLE_SYNC, canConnectWorkoutSync, createAuthenticator, createWorkoutProjectionTransport, reconcileLegacyOverlays, reconcileLegacySets, uploadChanges } from './connector';
import { powersync } from './database';
import { createOwnerTransitions, purgeOwnerChanges } from './exercise-sync';
import { migrateExerciseDefinitions, preserveExerciseData } from './exercise-migration';
import type { MigrationStore } from './exercise-migration';
import { importPrivateWorkoutSessions, importPrivateWorkoutTemplates, preserveWorkoutGraphs } from './workout-migration';
import { createProjectionJournal, reconcileWorkoutProjections } from './workout-sync';
import { newId } from './ids';

const workoutTransitions = createWorkoutScopeTransitions(powersync as unknown as MigrationStore);
export const transitionWorkoutScope = workoutTransitions.transition;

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
    await preserveWorkoutGraphs(store, existing, current);
    if (!await transitionWorkoutScope(null, current)) { if (current()) throw new Error('Workout scope changed.'); return; }
    if (!current()) return;
    if (owner) {
      const session = LOCAL_PREVIEW ? null : await supabase.auth.getSession();
      if (session?.error) throw session.error;
      const verified = LOCAL_PREVIEW ? owner : session?.data.session?.user.id;
      if (!current()) return;
      if (verified !== owner || getCurrentAuthOwner() !== owner) throw new Error('Account changed during initialization.');
      if (existing === owner) {
        const result = await migrateExerciseDefinitions(store, owner, existing, () => current() && getCurrentAuthOwner() === owner);
        const templateImport = await importPrivateWorkoutTemplates(store, owner, existing, () => current() && getCurrentAuthOwner() === owner);
        const sessionImport = await importPrivateWorkoutSessions(store, owner, existing, () => current() && getCurrentAuthOwner() === owner);
        recoveryWarning = result.unresolved + templateImport.unresolved + sessionImport.unresolved > 0;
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
    const store = powersync as unknown as MigrationStore;
    const templateImport = await importPrivateWorkoutTemplates(store, owner, owner, () => current() && getCurrentAuthOwner() === owner);
    const sessionImport = await importPrivateWorkoutSessions(store, owner, owner, () => current() && getCurrentAuthOwner() === owner);
    recoveryWarning = result.unresolved + templateImport.unresolved + sessionImport.unresolved > 0;
    const unverified = await powersync.getOptional<{ n: number }>("SELECT count(*) AS n FROM exercise_recovery WHERE source IN ('exercise', 'workout_plan', 'workout_plan_item', 'workout_session', 'workout_set') AND (owner_id IS NULL OR owner_id <> ? OR database_owner IS NULL OR database_owner <> ?)", [owner, owner]);
    recoveryWarning ||= (unverified?.n ?? 0) > 0;
    if (!current() || getCurrentAuthOwner() !== owner) throw new Error('Account changed during initialization.');
    if (!await transitionWorkoutScope({kind: 'account', ownerId: owner}, () => current() && getCurrentAuthOwner() === owner)) { if (current()) throw new Error('Workout scope changed.'); return; }
    if (LOCAL_PREVIEW) {
      await powersync.execute('INSERT OR IGNORE INTO profiles (id, unit_pref, is_trainer) VALUES (?, ?, ?)', [PREVIEW_USER_ID, 'kg', 0]);
    } else if (canConnectWorkoutSync(POWERSYNC_URL,PRIVACY_COMPATIBLE_SYNC,WORKOUTS_COMPATIBLE_SYNC)) {
      await powersync.connect({ powerSyncEndpoint: POWERSYNC_URL!, authenticator: createAuthenticator(), upload: uploadChanges });
    } else if (POWERSYNC_URL) {
      // Workouts requires a separately verified projection contract and queue preflight.
      console.warn('[sync] Connection paused until a compatible workouts configuration is available.');
    } else {
      console.warn('[sync] EXPO_PUBLIC_POWERSYNC_URL is not set: data stays on this device.');
    }
  },
});

/** Finish the account transition before opening a guest workspace. */
export async function enterGuestWorkoutScope(current:()=>boolean) {
  await transitions.transition(null);
  if(!current()) return false;
  return transitionWorkoutScope({kind:'guest'},current);
}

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
      await purgeWorkoutScope(tx, owner);
    });
  });
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const owner = auth.status === 'signed-in' ? auth.session.user.id : null;
  const [generation, setGeneration] = React.useState(0);
  const [projectionWarning, setProjectionWarning] = React.useState(false);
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

  React.useEffect(() => {
    if (!owner || initialization?.key!==key || initialization.error || LOCAL_PREVIEW || !canConnectWorkoutSync(POWERSYNC_URL,PRIVACY_COMPATIBLE_SYNC,WORKOUTS_COMPATIBLE_SYNC)) return;
    let live=true, busy=false, queued=false;
    const abort=new AbortController(), scope={kind:'account' as const,ownerId:owner};
    const current=()=>live && !abort.signal.aborted && getCurrentAuthOwner()===owner;
    const journal=createProjectionJournal({store:powersync as unknown as Parameters<typeof createProjectionJournal>[0]['store'],scope,newId,
      readSnapshot:(tx,valid)=>readWorkouts({readTransaction:work=>work(tx)},scope,valid,{preferLocal:true})});
    const transport=createWorkoutProjectionTransport(owner,current);
    const trigger=()=>{
      if(!current()) return;
      queued=true;if(busy) return;busy=true;
      void (async()=>{
        try {
          do {
            queued=false;
            let legacyFailed=false;
            try {await reconcileLegacySets(powersync as unknown as Parameters<typeof reconcileLegacySets>[0],owner,current,newId);} catch {legacyFailed=true;}
            try {await reconcileLegacyOverlays(powersync as unknown as Parameters<typeof reconcileLegacyOverlays>[0],owner,current,newId);} catch {legacyFailed=true;}
            await reconcileWorkoutProjections(journal,transport,newId,current);
            if(legacyFailed) throw new Error('Legacy workout sync is pending.');
          } while(queued && current());
          if(current()) setProjectionWarning(false);
        } catch {if(current()) setProjectionWarning(true);}
        finally {busy=false;}
      })();
    };
    const names=['local_workout_templates','local_workout_template_items','local_workout_sessions','local_workout_session_items','local_workout_slots','local_workout_control','personal_exercises','exercises','workout_legacy_attestation_fixture'];
    for(const name of names) powersync.watch(`SELECT id FROM ${name}`,[],{onResult:trigger,onError(){if(current()) setProjectionWarning(true);}},{signal:abort.signal});
    const unsubscribe=powersync.registerListener({statusChanged(status){if(status.connected) trigger();}});
    const foreground=AppState.addEventListener('change',state=>{if(state==='active') trigger();});
    trigger();
    return ()=>{live=false;abort.abort();unsubscribe();foreground.remove();};
  },[owner,key,initialization]);

  if (!owner || initialization?.key !== key || initialization.error) {
    return <View className="bg-background flex-1 items-center justify-center gap-4 px-8">
      {initialization?.key === key && initialization.error ? <><Text accessibilityRole="alert">Could not open local data. Please try again.</Text><Button onPress={() => setGeneration(value => value + 1)}><Text>Try again</Text></Button></> : <><ActivityIndicator /><Text>Opening your data…</Text></>}
    </View>;
  }
  return <PowerSyncContext.Provider value={powersync}>
    {recoveryWarning ? <Text accessibilityRole="alert">Some older exercise or workout data could not be migrated. It remains on this device. Data available only in the cloud cannot be recovered automatically.</Text> : null}
    {projectionWarning ? <Text accessibilityRole="alert">Workout sync is pending. Your saved workouts remain on this device and will retry.</Text> : null}
    {children}
  </PowerSyncContext.Provider>;
}
