import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import * as React from 'react';
import { Platform } from 'react-native';

import type { Permission } from './reminder-permission';
import { isWaterReminder, planChanges, type Reminder } from './reminder-schedule';

/** Reminders are notifications this phone schedules for itself: no server, and they work offline. */
export const REMINDERS_SUPPORTED = true;

const CHANNEL = 'water-reminders';

// Without a handler, a reminder that comes while the app is open isn't shown.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
});

function permissionOf({ granted, canAskAgain, ios }: Notifications.NotificationPermissionsStatus): Permission {
  if (granted || ios?.status === IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return canAskAgain ? 'ask' : 'blocked';
}

export async function readPermission(): Promise<Permission> {
  return permissionOf(await Notifications.getPermissionsAsync());
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Water reminders', importance: AndroidImportance.DEFAULT,
  });
}

/** Shows the phone's own question, if it can still be asked. */
export async function askPermission(): Promise<Permission> {
  // Android 13+ doesn't show the question until the app has a channel.
  await ensureChannel();
  return permissionOf(await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  }));
}

async function apply(wanted: readonly Reminder[]) {
  if (wanted.length) await ensureChannel();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const { cancel, add } = planChanges(
    scheduled.map(({ identifier, content }) => ({
      id: identifier, at: typeof content.data?.at === 'number' ? content.data.at : null, body: content.body,
    })),
    wanted
  );
  for (const id of cancel) await Notifications.cancelScheduledNotificationAsync(id);
  for (const { id, at, body } of add) {
    if (at.getTime() <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title: 'Water', body, data: { at: at.getTime() } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  }
}

let queue: Promise<unknown> = Promise.resolve();
let latest = 0;

/** Makes the phone's waiting reminders match `wanted`. One update at a time; an outdated one is skipped. */
export function applyReminders(wanted: readonly Reminder[]): Promise<void> {
  const turn = ++latest;
  const run = queue.then(() => (turn === latest ? apply(wanted) : undefined));
  queue = run.catch(() => {});
  return run;
}

/** Calls `onTap` once for each reminder tapped, also when the tap started the app. */
export function useReminderTap(onTap: () => void) {
  const response = Notifications.useLastNotificationResponse();
  React.useEffect(() => {
    if (!response || !isWaterReminder(response.notification.request.identifier)) return;
    void Notifications.clearLastNotificationResponseAsync();
    onTap();
  }, [response, onTap]);
}
