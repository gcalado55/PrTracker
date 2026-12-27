import type { Permission } from './reminder-permission';
import type { Reminder } from './reminder-schedule';

/** Browsers can't schedule notifications for later, so reminders only exist in the phone app. */
export const REMINDERS_SUPPORTED = false;

export async function readPermission(): Promise<Permission> {
  return 'blocked';
}
export async function askPermission(): Promise<Permission> {
  return 'blocked';
}
export async function readExactTimes(): Promise<boolean> {
  return true;
}
export async function askExactTimes(): Promise<boolean> {
  return true;
}
export async function applyReminders(_wanted: readonly Reminder[]): Promise<void> {}
export async function openCategorySettings(): Promise<void> {}
export async function dismissReminders(_outdated: (at: Date) => boolean): Promise<void> {}
export function useReminderTap(_onTap: () => void) {}
