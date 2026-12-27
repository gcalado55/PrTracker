import { reloadAppAsync } from 'expo';
import * as React from 'react';
import { AppState, Platform } from 'react-native';

const currentZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const startZone = currentZone();

/** Whether the phone's time zone is another one than when the app started. */
export function timeZoneChanged(): boolean {
  return Platform.OS !== 'web' && currentZone() !== startZone;
}

const unfinished = new Set<Promise<unknown>>();
/** Makes a restart wait for `work`, e.g. saving what someone just did. */
export function finishBeforeRestart(work: Promise<unknown>) {
  unfinished.add(work);
  work.catch(() => {}).finally(() => unfinished.delete(work));
}

async function restart() {
  // A tapped notification can arrive just after the app comes to the front.
  await new Promise((resolve) => setTimeout(resolve, 300));
  await Promise.allSettled(unfinished);
  await reloadAppAsync('The time zone changed');
}

/**
 * Starts the app's JavaScript again when someone comes back to it in another time zone.
 * `Date` keeps the zone it started with (only `Intl` follows the phone), so every day and
 * reminder would stay on the old one until the phone ends the app.
 */
export function useTimeZoneRestart() {
  React.useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active' && timeZoneChanged()) void restart();
    });
    return () => listener.remove();
  }, []);
}
