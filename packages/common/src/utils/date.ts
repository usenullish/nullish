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

/**
 * The 31st of December of the year of a date (in UTC).
 *
 * @example lastDayOfYear(new Date("2026-03-15")) // 2026-12-31
 */
export const lastDayOfYear = (date: Date): Date =>
  new Date(Date.UTC(date.getUTCFullYear(), 11, 31));

/**
 * The 1st of January of a year (in UTC).
 *
 * @example firstDayOfYearFromYear(2026) // 2026-01-01
 */
export const firstDayOfYearFromYear = (year: number): Date => new Date(Date.UTC(year, 0, 1));

/**
 * The 31st of December of a year (in UTC).
 *
 * @example lastDayOfYearFromYear(2026) // 2026-12-31
 */
export const lastDayOfYearFromYear = (year: number): Date => new Date(Date.UTC(year, 11, 31));

/**
 * The earliest of the dates.
 *
 * @example earliestDate([new Date("2026-06-01"), new Date("2026-03-01")]) // 2026-03-01
 */
export const earliestDate = (dates: [Date, ...Date[]]): Date =>
  new Date(Math.min(...dates.map((date) => date.getTime())));

/**
 * The latest of the dates.
 *
 * @example latestDate([new Date("2026-06-01"), new Date("2026-03-01")]) // 2026-06-01
 */
export const latestDate = (dates: [Date, ...Date[]]): Date =>
  new Date(Math.max(...dates.map((date) => date.getTime())));
