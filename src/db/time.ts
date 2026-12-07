/**
 * Timestamps in the on-device database are ISO 8601 text in UTC.
 *
 * - Written on the phone: `toTimestamp(new Date())` → "2026-12-07T08:00:00.000Z".
 * - Synced from Postgres: "2026-12-07T08:00:00.000000Z" (microseconds).
 *
 * Both sort correctly as text, so `ORDER BY measured_at` works on mixed rows.
 */
export function toTimestamp(date: Date): string {
  return date.toISOString();
}

/**
 * Parses either form. Hermes' Date parser doesn't accept more than 3 fraction
 * digits (or a space instead of "T"), so normalize first.
 */
export function parseTimestamp(text: string): Date {
  const normalized = text.replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1');
  return new Date(normalized);
}
