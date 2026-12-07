import { wrapPowerSyncWithDrizzle } from '@powersync/drizzle-driver';

import { powersync } from './database';
import { drizzleSchema } from './schema';

export { powersync } from './database';
export * from './schema';

/**
 * Typed queries on the on-device database. Reads and writes are local and
 * instant; PowerSync uploads writes and downloads other changes in the background.
 *
 *   const rows = useQuery(toCompilableQuery(db.select().from(bodyWeights)));
 */
export const db = wrapPowerSyncWithDrizzle(powersync, { schema: drizzleSchema });
