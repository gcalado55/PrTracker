import * as React from 'react';
import { AppState } from 'react-native';

import { askPermission, readPermission } from './reminders';

/** ask: the phone can still show its question. blocked: only the phone's settings can change it. */
export type Permission = 'granted' | 'ask' | 'blocked';

let current: Permission | null = null;
const listeners = new Set<() => void>();
function publish(next: Permission) {
  if (next === current) return;
  current = next;
  listeners.forEach((listener) => listener());
}

const refresh = () => readPermission().then(publish, () => {});

export async function requestPermission(): Promise<Permission> {
  const next = await askPermission();
  publish(next);
  return next;
}

/** Whether this phone lets the app notify, checked again whenever the app comes back. Null until known. Never asks. */
export function usePermission(): Permission | null {
  React.useEffect(() => {
    void refresh();
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') void refresh(); });
    return () => listener.remove();
  }, []);
  return React.useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => null
  );
}
