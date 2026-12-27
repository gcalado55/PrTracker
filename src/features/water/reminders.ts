import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import * as React from 'react';
import { Linking, Platform } from 'react-native';

import { finishBeforeRestart, timeZoneChanged } from '@/lib/time-zone';

import type { Permission } from './reminder-permission';
import { isWaterReminder, planChanges, type Reminder } from './reminder-schedule';

/** Reminders are notifications this phone schedules for itself: no server, and they work offline. */
export const REMINDERS_SUPPORTED = true;

const CHANNEL = 'water-reminders';
/** When a reminder was tapped just before the app restarted itself for a new time zone. */
const TAPPED_KEY = 'prtracker.water-reminder-tapped';

// Without a handler, a reminder that comes while the app is open isn't shown.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
});

async function permissionOf({ granted, canAskAgain, ios }: Notifications.NotificationPermissionsStatus): Promise<Permission> {
  if (!granted && ios?.status !== IosAuthorizationStatus.PROVISIONAL) return canAskAgain ? 'ask' : 'blocked';
  // Null on iPhone, and on Android until the first reminder is set.
  const channel = await Notifications.getNotificationChannelAsync(CHANNEL);
  return channel?.importance === AndroidImportance.NONE ? 'category-off' : 'granted';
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

/** Opens Android's page for the "Water reminders" category. */
export async function openCategorySettings(): Promise<void> {
  await Linking.sendIntent('android.settings.CHANNEL_NOTIFICATION_SETTINGS', [
    { key: 'android.provider.extra.APP_PACKAGE', value: Constants.expoConfig?.android?.package ?? '' },
    { key: 'android.provider.extra.CHANNEL_ID', value: CHANNEL },
  ]);
}

/** Always true on iPhone and before Android 12. Newer Android starts with no. */
export async function readExactTimes(): Promise<boolean> {
  return (await Notifications.getExactAlarmPermissionsAsync()).granted;
}

/** Opens Android's page for it. Never resolves if it's taken away there, because Android then closes the app. */
export async function askExactTimes(): Promise<boolean> {
  return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
}

/**
 * Whether the waiting reminders were set with exact times; null when that's not known.
 * Android keeps a reminder the way it was set, and drops the exact ones when the permission
 * is taken away, while the list below still names them. That also closes the app, so on
 * Android they are all set again after each start and each time the permission changes.
 */
let setExact: boolean | null = Platform.OS === 'android' ? null : true;

async function apply(wanted: readonly Reminder[]) {
  if (wanted.length) await ensureChannel();
  const exact = await readExactTimes();
  const setAgain = exact !== setExact;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const { cancel, add } = planChanges(
    scheduled.map(({ identifier, content }) => ({
      id: identifier, at: !setAgain && typeof content.data?.at === 'number' ? content.data.at : null, body: content.body,
    })),
    wanted
  );
  for (const id of cancel) await Notifications.cancelScheduledNotificationAsync(id);
  for (const { id, at, body } of add) {
    if (at.getTime() <= Date.now()) {
      await Notifications.cancelScheduledNotificationAsync(id);
      continue;
    }
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title: 'Water', body, data: { at: at.getTime() } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  }
  setExact = exact;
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

/** Takes reminders that no longer apply off the phone's list. `outdated` gets the time each was set for. */
export async function dismissReminders(outdated: (at: Date) => boolean): Promise<void> {
  for (const { request: { identifier, content } } of await Notifications.getPresentedNotificationsAsync()) {
    if (!isWaterReminder(identifier) || typeof content.data?.at !== 'number') continue;
    if (outdated(new Date(content.data.at))) await Notifications.dismissNotificationAsync(identifier);
  }
}

/** Calls `onTap` once for each reminder tapped, also when the tap started the app. */
export function useReminderTap(onTap: () => void) {
  const response = Notifications.useLastNotificationResponse();
  React.useEffect(() => {
    if (!response || !isWaterReminder(response.notification.request.identifier)) return;
    // The app is about to start again, which would lose the tap.
    if (timeZoneChanged()) finishBeforeRestart(AsyncStorage.setItem(TAPPED_KEY, String(Date.now())));
    void Notifications.clearLastNotificationResponseAsync();
    onTap();
  }, [response, onTap]);
  React.useEffect(() => {
    AsyncStorage.getItem(TAPPED_KEY).then(async (tapped) => {
      if (tapped === null) return;
      await AsyncStorage.removeItem(TAPPED_KEY);
      if (Date.now() - Number(tapped) < 60_000) onTap();
    }).catch(() => {});
  }, [onTap]);
}
