import { toCompilableQuery } from '@powersync/drizzle-driver';
import { eq } from 'drizzle-orm';
import * as React from 'react';

import { db, profiles } from '@/db';
import { useSession } from '@/features/auth/auth-provider';
import { resolveVolumeUnit, type VolumeUnit } from '@/lib/volume';

import { type Read, useRead } from './use-water';

/**
 * The unit for water: the user's choice, or the one that goes with kg / lb until they choose.
 * Until `read.ready`, `unit` is only a guess, so don't show amounts yet.
 */
export function useVolumeUnit() {
  const userId = useSession().user.id;
  const { data, ready, error, retry } = useRead(
    toCompilableQuery(
      db.select({ volume: profiles.volume_unit, weight: profiles.unit_pref }).from(profiles).where(eq(profiles.id, userId))
    )
  );
  const row = data[0];

  const setUnit = React.useCallback(
    async (unit: VolumeUnit) => {
      await db.update(profiles).set({ volume_unit: unit }).where(eq(profiles.id, userId));
    },
    [userId]
  );

  const read: Read = { ready, error, retry };
  return { read, unit: resolveVolumeUnit(row?.volume, row?.weight ?? 'kg'), canChange: !!row, setUnit };
}
