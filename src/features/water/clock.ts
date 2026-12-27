/** What someone typed as a time of day. `pm` is null on a 24-hour clock. */
export type ClockText = { hours: string; minutes: string; pm: boolean | null };

/** 24-hour clock numbers, or null when it isn't a real time. An empty minutes field counts as :00. */
export function parseClock({ hours, minutes, pm }: ClockText): { hours: number; minutes: number } | null {
  if (!/^\d{1,2}$/.test(hours.trim()) || !/^\d{0,2}$/.test(minutes.trim())) return null;
  const h = Number(hours);
  const m = Number(minutes || '0');
  if (m > 59) return null;
  if (pm === null) return h <= 23 ? { hours: h, minutes: m } : null;
  if (h < 1 || h > 12) return null;
  return { hours: (h % 12) + (pm ? 12 : 0), minutes: m };
}

export function clockText(hours: number, minutes: number, twelveHour: boolean): ClockText {
  const mm = String(minutes).padStart(2, '0');
  if (!twelveHour) return { hours: String(hours).padStart(2, '0'), minutes: mm, pm: null };
  return { hours: String(hours % 12 || 12), minutes: mm, pm: hours >= 12 };
}
