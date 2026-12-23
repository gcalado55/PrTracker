import { PowerSyncDatabase } from '@powersync/web';

import { LOCAL_PREVIEW } from '@/lib/preview';

import { syncLogger } from './logger';
import { AppSchema } from './schema';

/**
 * The browser database: SQLite compiled to WebAssembly, in a web worker.
 * Web is a development convenience for PrTracker; the apps are iOS and Android.
 *
 * Metro can't bundle web workers, so the worker files are copied into
 * public/@powersync by `npm run powersync:web-assets` (runs on npm install).
 *
 * Multi-tab sync is off: it runs sync in a SharedWorker, and some embedded
 * browsers (including the one we test in) block network requests from
 * SharedWorkers. One tab at a time is plenty for development.
 */
const WORKER = '/@powersync/worker.js';

export const powersync = new PowerSyncDatabase({
  schema: AppSchema,
  logger: syncLogger,
  database: { dbFilename: LOCAL_PREVIEW ? 'prtracker-preview.db' : 'prtracker.db', worker: WORKER, enableMultiTabs: false },
  sync: { worker: WORKER },
});
