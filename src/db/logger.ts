import { LogLevels, createConsoleLogger, type PowerSyncLogger } from '@powersync/common';

/** Failures that just mean "no signal right now" (or the server is briefly unreachable). */
// Web: "Failed to fetch" / "network error"; iOS & Android (expo/fetch): "fetch failed: Could not connect…".
const NETWORK_FAILURE =
  /failed to fetch|fetch failed|network request failed|network ?error|load failed|could not connect|connection (refused|reset|lost)|offline|aborted|timed? ?out/i;

function errorMessage(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && 'message' in error) return String((error as { message: unknown }).message);
  return String(error);
}

const consoleLogger = createConsoleLogger({ minLevel: LogLevels.warn });

/**
 * PowerSync's log output. Being offline is normal for a gym app, so the SDK's
 * "Sync error: Failed to fetch" while offline is logged as a warning, not an
 * error (in dev builds, errors pop up as red overlays). Real errors stay errors.
 */
export const syncLogger: PowerSyncLogger = {
  log(record) {
    if (record.level >= LogLevels.error && NETWORK_FAILURE.test(errorMessage(record.error))) {
      consoleLogger.log({ ...record, level: LogLevels.warn });
      return;
    }
    consoleLogger.log(record);
  },
};
