import AsyncStorage from '@react-native-async-storage/async-storage';
import { PowerSyncContext } from '@powersync/react';
import * as React from 'react';

import { useAuth } from '@/features/auth/auth-provider';
import { LOCAL_PREVIEW, PREVIEW_USER_ID } from '@/lib/preview';

import { POWERSYNC_URL, createAuthenticator, uploadChanges } from './connector';
import { powersync } from './database';

/** Which user's data the on-device database holds. */
const OWNER_KEY = LOCAL_PREVIEW ? 'prtracker.preview-db-owner' : 'prtracker.local-db-owner';

/**
 * Makes the on-device database available (`usePowerSync`, `useQuery`) and keeps
 * it in sync while someone is signed in.
 *
 * - The database works offline from the start; sync runs whenever there's signal.
 * - If a different account signs in (e.g. after deleting the account), the
 *   previous account's rows are wiped from the phone first.
 * - Without EXPO_PUBLIC_POWERSYNC_URL the app still works, local-only.
 */
export function SyncProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const userId = auth.status === 'signed-in' ? auth.session.user.id : null;

  React.useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    (async () => {
      const owner = await AsyncStorage.getItem(OWNER_KEY);
      if (owner && owner !== userId) await powersync.disconnectAndClear();
      await AsyncStorage.setItem(OWNER_KEY, userId);
      if (cancelled) return;

      if (LOCAL_PREVIEW) {
        await powersync.execute(
          'INSERT OR IGNORE INTO profiles (id, unit_pref, is_trainer) VALUES (?, ?, ?)',
          [PREVIEW_USER_ID, 'kg', 0]
        );
        return;
      }

      if (!POWERSYNC_URL) {
        console.warn('[sync] EXPO_PUBLIC_POWERSYNC_URL is not set: data stays on this device.');
        return;
      }
      await powersync.connect({
        powerSyncEndpoint: POWERSYNC_URL,
        authenticator: createAuthenticator(),
        upload: uploadChanges,
      });
    })().catch((error) => console.error('[sync] Could not start sync', error));

    return () => {
      cancelled = true;
    };
  }, [userId]);

  return <PowerSyncContext.Provider value={powersync}>{children}</PowerSyncContext.Provider>;
}
