/**
 * Formats a date as a plain `YYYY-MM-DD` string in the local time zone.
 *
 * Unlike `date.toISOString().slice(0, 10)`, which uses UTC, the result is the calendar day the user
 * sees: shortly after midnight in Switzerland, UTC is still on the previous day.
 *
 * The `en-CA` locale is used because it formats dates as year-month-day.
 *
 * @example toLocalDateString(new Date(2026, 2, 1)) // "2026-03-01"
 */
export const toLocalDateString = (date: Date): string =>
  new Intl.DateTimeFormat("en-CA").format(date);

/**
 * Numbers the month of a date (in UTC) so that months can be compared and counted, e.g. the months
 * from January to March are `monthIndex(march) - monthIndex(january) + 1`.
 *
 * @example monthIndex(new Date("2026-03-15")) // 2026 * 12 + 2 = 24314
 */
export const monthIndex = (date: Date): number => date.getUTCFullYear() * 12 + date.getUTCMonth();

/**
 * The 1st of January of the year of a date (in UTC).
 *
 * @example firstDayOfYear(new Date("2026-03-15")) // 2026-01-01
 */
export const firstDayOfYear = (date: Date): Date => new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
