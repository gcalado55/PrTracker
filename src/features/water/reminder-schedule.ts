import { formatVolumeLeft, formatVolume, type VolumeUnit } from '../../lib/volume.ts';
import { addDays, dayKey, type GoalChange, goalOn, goalReached, startOfDay, sumMl, type WaterEntry } from './water-model.ts';

/** Minutes after midnight, and hours between reminders. */
export type ReminderSettings = { enabled: boolean; start: number; end: number; everyHours: number };
export const DEFAULT_REMINDERS: ReminderSettings = { enabled: false, start: 9 * 60, end: 21 * 60, everyHours: 2 };
export const EVERY_HOURS = [1, 2, 3, 4] as const;

/** iOS keeps a limited number of waiting notifications; 4 days at 15 a day stays under it. */
export const MAX_PENDING = 60;
export const MAX_PER_DAY = 15;
/** No reminder this soon after a drink. */
const QUIET_MS = 30 * 60_000;

export type Reminder = { id: string; at: Date; body: string };

/** All of Water's notifications start with this, so nothing else is ever touched. */
const PREFIX = 'water:';
export function isWaterReminder(id: string): boolean {
  return id.startsWith(PREFIX);
}

export function reminderTimes({ start, end, everyHours }: ReminderSettings): number[] {
  const times: number[] = [];
  for (let time = start; time <= end; time += everyHours * 60) times.push(time);
  return times;
}

/** Why a schedule can't be used, or null when it can. */
export function scheduleProblem(settings: ReminderSettings): 'order' | 'too-many' | null {
  if (settings.end <= settings.start) return 'order';
  return reminderTimes(settings).length > MAX_PER_DAY ? 'too-many' : null;
}

/** The reminders that should be waiting on this phone right now, soonest first. */
export function wantedReminders({ settings, userId, goals, entries, unit, now }: {
  settings: ReminderSettings;
  userId: string;
  goals: readonly GoalChange[];
  /** At least today's. */
  entries: readonly WaterEntry[];
  unit: VolumeUnit;
  now: Date;
}): Reminder[] {
  if (!settings.enabled || scheduleProblem(settings)) return [];
  const times = reminderTimes(settings);
  const today = startOfDay(now);
  const drunk = sumMl(entries.filter((entry) => dayKey(entry.at) === dayKey(now)));
  const wanted: Reminder[] = [];
  const used = new Set<number>();

  for (let offset = 0; wanted.length < MAX_PENDING; offset++) {
    const day = addDays(today, offset);
    const key = dayKey(day);
    const goal = goalOn(goals, key);
    // Today is measured against what's been drunk; a later day starts from nothing.
    const total = offset === 0 ? drunk : 0;
    if (goal !== null && goalReached(total, goal)) continue;
    const body = goal === null ? 'Time for some water.'
      : total > 0 ? `${formatVolumeLeft(total, goal, unit)} left to reach your goal today.`
        : `Your goal today is ${formatVolume(goal, unit)}.`;
    for (const time of times) {
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, time);
      const ms = at.getTime();
      // When clocks go forward, two times can fall on the same moment.
      if (ms <= now.getTime() || used.has(ms) || wanted.length >= MAX_PENDING) continue;
      if (entries.some((entry) => entry.at.getTime() <= ms && ms - entry.at.getTime() <= QUIET_MS)) continue;
      used.add(ms);
      wanted.push({ id: `${PREFIX}${userId}:${key}:${time}`, at, body });
    }
  }
  return wanted;
}

/** Whether a reminder that was shown no longer applies: another day, a drink since, or the goal reached. */
export function reminderOutdated(at: Date, goals: readonly GoalChange[], entries: readonly WaterEntry[], now: Date): boolean {
  const today = dayKey(now);
  if (dayKey(at) !== today) return true;
  const drinks = entries.filter((entry) => dayKey(entry.at) === today);
  const goal = goalOn(goals, today);
  return drinks.some((entry) => entry.at >= at) || (goal !== null && goalReached(sumMl(drinks), goal));
}

/**
 * What to change on the phone. Adding a reminder replaces the one with the same id, so a
 * changed one isn't cancelled first: closing the app halfway never leaves a time without
 * its reminder. Identical ones stay, and notifications that aren't Water's are left alone.
 */
export function planChanges(
  scheduled: readonly { id: string; at: number | null; body: string | null }[],
  wanted: readonly Reminder[]
): { cancel: string[]; add: Reminder[] } {
  const keep = new Set<string>();
  const cancel: string[] = [];
  const byId = new Map(wanted.map((reminder) => [reminder.id, reminder]));
  for (const { id, at, body } of scheduled) {
    if (!isWaterReminder(id)) continue;
    const match = byId.get(id);
    if (match && match.at.getTime() === at && match.body === body) keep.add(id);
    else if (!match) cancel.push(id);
  }
  return { cancel, add: wanted.filter((reminder) => !keep.has(reminder.id)) };
}
