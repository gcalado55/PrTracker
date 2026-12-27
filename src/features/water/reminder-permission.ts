import * as React from 'react';
import { AppState } from 'react-native';

import { askExactTimes, askPermission, readExactTimes, readPermission } from './reminders';

/**
 * ask: the phone can still show its question. blocked: only the phone's settings can change it.
 * category-off: Android lets the app notify, but "Water reminders" is turned off there.
 */
export type Permission = 'granted' | 'ask' | 'blocked' | 'category-off';

/** Something the phone decides, shared by every screen that shows it. */
function phoneSetting<T>(read: () => Promise<T>) {
  let current: T | null = null;
  const listeners = new Set<() => void>();
  function publish(next: T) {
    if (next === current) return;
    current = next;
    listeners.forEach((listener) => listener());
  }
  return {
    publish,
    refresh: () => read().then(publish, () => {}),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    get: () => current,
  };
}

const permission = phoneSetting(readPermission);
const exactTimes = phoneSetting(readExactTimes);

/** The setting's value, checked again whenever the app comes back. Null until known. Never asks. */
function usePhoneSetting<T>({ refresh, subscribe, get }: ReturnType<typeof phoneSetting<T>>): T | null {
  React.useEffect(() => {
    void refresh();
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') void refresh(); });
    return () => listener.remove();
  }, [refresh]);
  return React.useSyncExternalStore(subscribe, get, () => null);
}

export async function requestPermission(): Promise<Permission> {
  const next = await askPermission();
  permission.publish(next);
  return next;
}

/** Opens Android's page for exact alarms. */
export async function requestExactTimes(): Promise<void> {
  exactTimes.publish(await askExactTimes());
}

/** Whether this phone lets the app notify. */
export const usePermission = () => usePhoneSetting(permission);

/** Whether reminders come exactly on time. Only Android can say no, and then holds them for up to an hour. */
export const useExactTimes = () => usePhoneSetting(exactTimes);
