import { toCompilableQuery } from '@powersync/drizzle-driver';
import { useQuery } from '@powersync/react';
import { eq } from 'drizzle-orm';
import * as React from 'react';

import { db, profiles } from '@/db';
import { useSession } from '@/features/auth/auth-provider';
import { resolveVolumeUnit, type VolumeUnit } from '@/lib/volume';

/** The unit for water: the user's choice, or the one that goes with kg / lb until they choose. */
export function useVolumeUnit() {
  const userId = useSession().user.id;
  const { data } = useQuery(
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

  return { unit: resolveVolumeUnit(row?.volume, row?.weight ?? 'kg'), canChange: !!row, setUnit };
}
