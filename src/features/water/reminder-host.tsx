import { router } from 'expo-router';
import * as React from 'react';

import { useSession } from '@/features/auth/auth-provider';

import { useExactTimes, usePermission } from './reminder-permission';
import { type Reminder, reminderOutdated, wantedReminders } from './reminder-schedule';
import { useReminderSettings } from './reminder-store';
import { applyReminders, dismissReminders, REMINDERS_SUPPORTED, useReminderTap } from './reminders';
import { useNow, useWaterEntries, useWaterGoals } from './use-water';
import { useVolumeUnit } from './use-volume-unit';
import { addDays, startOfDay } from './water-model';

/**
 * Keeps this phone's waiting reminders right while the app is open: after a
 * drink, a new goal, unit or schedule, a new day and a new time zone. Draws nothing.
 */
export function ReminderHost() {
  return REMINDERS_SUPPORTED ? <Scheduler /> : null;
}

function openWater() {
  if (router.canDismiss()) router.dismissAll();
  // A new value each time makes Water start over on Log, today, even when it's already open.
  router.navigate({ pathname: '/water', params: { from: String(Date.now()) } });
}

function Scheduler() {
  const userId = useSession().user.id;
  const settings = useReminderSettings(userId);
  const permission = usePermission();
  const exact = useExactTimes();
  const now = useNow();
  const { unit, read: { ready: unitReady } } = useVolumeUnit();
  const today = startOfDay(now);
  // From yesterday: a drink just before midnight holds back a reminder just after it.
  const { ready: entriesReady, entries } = useWaterEntries(addDays(today, -1), addDays(today, 1));
  const { ready: goalsReady, goals } = useWaterGoals();
  const applied = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!settings || !permission || exact === null) return;
    let wanted: Reminder[] = [];
    if (settings.enabled && permission === 'granted') {
      // Until the drinks, the goal and the unit are read, keep what's already scheduled.
      if (!entriesReady || !goalsReady || !unitReady) return;
      wanted = wantedReminders({ settings, userId, goals, entries, unit, now });
    }
    // The permission counts too: while notifications are off, iOS hides the reminders it still
    // holds, so they can only be cleared once they're allowed again.
    // Exact times too: a waiting reminder keeps the kind it was set with.
    const signature = `${permission}${exact}${JSON.stringify(wanted)}`;
    if (signature === applied.current) return;
    applied.current = signature;
    applyReminders(wanted).catch((error) => {
      // Tried again at the next change, or within a minute.
      if (applied.current === signature) applied.current = null;
      console.warn('[water] Could not update reminders', error);
    });
  }, [settings, permission, exact, entriesReady, goalsReady, unitReady, goals, entries, unit, now, userId]);

  React.useEffect(() => {
    if (!entriesReady || !goalsReady) return;
    dismissReminders((at) => reminderOutdated(at, goals, entries, now)).catch(() => {});
  }, [entriesReady, goalsReady, goals, entries, now]);

  useReminderTap(openWater);
  return null;
}
