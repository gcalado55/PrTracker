import { toCompilableQuery } from '@powersync/drizzle-driver';
import { useQuery } from '@powersync/react';
import { eq } from 'drizzle-orm';
import * as React from 'react';

import { db, profiles } from '@/db';
import { useSession } from '@/features/auth/auth-provider';
import type { WeightUnit } from '@/lib/units';

/**
 * The user's display unit (profiles.unit_pref). Defaults to kg until the
 * profile row has synced to this phone; `canChange` is false until then.
 */
export function useWeightUnit() {
  const userId = useSession().user.id;
  const { data } = useQuery(
    toCompilableQuery(db.select({ unit: profiles.unit_pref }).from(profiles).where(eq(profiles.id, userId)))
  );
  const row = data[0];

  const setUnit = React.useCallback(
    async (unit: WeightUnit) => {
      await db.update(profiles).set({ unit_pref: unit }).where(eq(profiles.id, userId));
    },
    [userId]
  );

  return { unit: (row?.unit ?? 'kg') as WeightUnit, canChange: !!row, setUnit };
}
