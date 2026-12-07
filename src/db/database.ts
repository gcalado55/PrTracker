import { PowerSyncDatabase } from '@powersync/react-native';

import { syncLogger } from './logger';
import { AppSchema } from './schema';

/**
 * The on-device database (iOS / Android): SQLite via op-sqlite, kept in sync by PowerSync.
 * Web uses database.web.ts instead (Metro picks the file by platform).
 */
export const powersync = new PowerSyncDatabase({
  schema: AppSchema,
  logger: syncLogger,
  database: { dbFilename: 'prtracker.db' },
});
