import AsyncStorage from '@react-native-async-storage/async-storage';
import * as React from 'react';

import { DEFAULT_REMINDERS, EVERY_HOURS, type ReminderSettings, scheduleProblem } from './reminder-schedule';

/**
 * Reminder settings, saved on this phone only and per account, so someone with
 * two phones isn't reminded twice. The form and the scheduler share one copy.
 */
const keyOf = (userId: string) => `prtracker.water-reminders.${userId}`;

let current: { userId: string; settings: ReminderSettings } | null = null;
const listeners = new Set<() => void>();

function publish(userId: string, settings: ReminderSettings) {
  current = { userId, settings };
  listeners.forEach((listener) => listener());
}

function parse(saved: string | null): ReminderSettings {
  try {
    const value = JSON.parse(saved ?? 'null') as ReminderSettings | null;
    const valid = value && typeof value.enabled === 'boolean' && Number.isInteger(value.start) && Number.isInteger(value.end) &&
      EVERY_HOURS.some((hours) => hours === value.everyHours) && !scheduleProblem(value);
    return valid ? value : DEFAULT_REMINDERS;
  } catch {
    return DEFAULT_REMINDERS;
  }
}

export async function saveReminderSettings(userId: string, settings: ReminderSettings) {
  await AsyncStorage.setItem(keyOf(userId), JSON.stringify(settings));
  publish(userId, settings);
}

/** For a deleted account: nothing stays behind, and an open screen stops scheduling at once. */
export async function forgetReminderSettings(userId: string) {
  publish(userId, DEFAULT_REMINDERS);
  await AsyncStorage.removeItem(keyOf(userId));
}

/** Null until they are read. */
export function useReminderSettings(userId: string): ReminderSettings | null {
  React.useEffect(() => {
    if (current?.userId === userId) return;
    let active = true;
    AsyncStorage.getItem(keyOf(userId))
      .catch(() => null)
      .then((saved) => { if (active && current?.userId !== userId) publish(userId, parse(saved)); });
    return () => { active = false; };
  }, [userId]);
  return React.useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => (current?.userId === userId ? current.settings : null),
    () => null
  );
}
