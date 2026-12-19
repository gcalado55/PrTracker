import AsyncStorage from '@react-native-async-storage/async-storage';
import * as React from 'react';
import { Uniwind } from 'uniwind';

/**
 * Profile → Appearance: follow the phone, or force light or dark. Uniwind only
 * keeps the choice in memory, so it is saved on this device and restored at
 * startup, before the splash screen hides (no flash of the wrong theme).
 * Per device on purpose, like the phone's own setting.
 */
export const APPEARANCES = ['system', 'light', 'dark'] as const;
export type Appearance = (typeof APPEARANCES)[number];

const KEY = 'prtracker.appearance';

export function setAppearance(appearance: Appearance) {
  Uniwind.setTheme(appearance);
  AsyncStorage.setItem(KEY, appearance).catch(() => {
    // Not saved: the choice still applies until the app restarts.
  });
}

/** Restores the saved choice once; true when done (or nothing was saved). */
export function useRestoredAppearance() {
  const [restored, setRestored] = React.useState(false);
  React.useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((saved) => {
        if (APPEARANCES.includes(saved as Appearance)) Uniwind.setTheme(saved as Appearance);
      })
      .catch(() => {})
      .finally(() => setRestored(true));
  }, []);
  return restored;
}
