/** Durations are stored in whole seconds. */

/** What the database accepts (workout_sets check constraint): up to a day. */
export const DURATION_S = { max: 86_400 } as const;

export type DurationText = { hours: string; minutes: string; seconds: string };

/** "0:45", "1:30", "1:05:00". */
export function formatDuration(seconds: number): string {
  const { hours, minutes, seconds: rest } = split(seconds);
  const two = (n: number) => String(n).padStart(2, '0');
  return hours ? `${hours}:${two(minutes)}:${two(rest)}` : `${minutes}:${two(rest)}`;
}

/** The three fields for a duration, empty where there's nothing to show. */
export function durationText(seconds: number | null): DurationText {
  if (seconds === null) return { hours: '', minutes: '', seconds: '' };
  const parts = split(seconds);
  return {
    hours: parts.hours ? String(parts.hours) : '',
    minutes: parts.hours || parts.minutes ? String(parts.minutes) : '',
    seconds: String(parts.seconds),
  };
}

/**
 * The three fields → seconds. Empty fields count as 0 and "90" seconds is fine.
 * 'empty' when nothing was typed, null when a field isn't a whole number.
 */
export function parseDuration(text: DurationText): number | 'empty' | null {
  const fields = [text.hours, text.minutes, text.seconds].map((field) => field.trim());
  if (fields.every((field) => !field)) return 'empty';
  if (!fields.every((field) => /^\d{0,5}$/.test(field))) return null;
  const [hours, minutes, seconds] = fields.map(Number);
  return hours * 3600 + minutes * 60 + seconds;
}

function split(total: number) {
  const whole = Math.round(total);
  return { hours: Math.floor(whole / 3600), minutes: Math.floor((whole % 3600) / 60), seconds: whole % 60 };
}
