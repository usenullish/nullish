import { describe, expect, test } from "bun:test";
import {
  earliestDate,
  firstDayOfYear,
  firstDayOfYearFromYear,
  lastDayOfYear,
  lastDayOfYearFromYear,
  latestDate,
  monthIndex,
} from "../../src/utils/date";

describe("monthIndex", () => {
  test("numbers a month from the year and the month", () => {
    expect(monthIndex(new Date("2026-03-15"))).toBe(2026 * 12 + 2);
  });

  test("gives the same number to every day of a month", () => {
    expect(monthIndex(new Date("2026-03-01"))).toBe(monthIndex(new Date("2026-03-31")));
  });

  test("follows December with January of the next year", () => {
    expect(monthIndex(new Date("2027-01-01")) - monthIndex(new Date("2026-12-31"))).toBe(1);
  });

  test("counts the months between two dates", () => {
    expect(monthIndex(new Date("2026-03-31")) - monthIndex(new Date("2026-01-01")) + 1).toBe(3);
  });

  test("uses the month in UTC", () => {
    expect(monthIndex(new Date("2026-03-31T23:30:00Z"))).toBe(2026 * 12 + 2);
  });
});

describe("firstDayOfYear", () => {
  test("returns the 1st of January of the year", () => {
    expect(firstDayOfYear(new Date("2026-03-15"))).toEqual(new Date("2026-01-01"));
  });

  test("keeps the 1st of January as it is", () => {
    expect(firstDayOfYear(new Date("2026-01-01"))).toEqual(new Date("2026-01-01"));
  });

  test("uses the year in UTC", () => {
    expect(firstDayOfYear(new Date("2026-12-31T23:30:00Z"))).toEqual(new Date("2026-01-01"));
  });
});

describe("lastDayOfYear", () => {
  test("returns the 31st of December of the year", () => {
    expect(lastDayOfYear(new Date("2026-03-15"))).toEqual(new Date("2026-12-31"));
  });

  test("keeps the 31st of December as it is", () => {
    expect(lastDayOfYear(new Date("2026-12-31"))).toEqual(new Date("2026-12-31"));
  });

  test("uses the year in UTC", () => {
    expect(lastDayOfYear(new Date("2026-01-01T00:30:00+01:00"))).toEqual(new Date("2025-12-31"));
  });
});

describe("firstDayOfYearFromYear", () => {
  test("returns the 1st of January of the year", () => {
    expect(firstDayOfYearFromYear(2026)).toEqual(new Date("2026-01-01"));
  });
});

describe("lastDayOfYearFromYear", () => {
  test("returns the 31st of December of the year", () => {
    expect(lastDayOfYearFromYear(2026)).toEqual(new Date("2026-12-31"));
  });
});

describe("earliestDate", () => {
  test("returns the earliest of the dates", () => {
    expect(
      earliestDate([new Date("2026-06-01"), new Date("2026-03-01"), new Date("2026-12-31")]),
    ).toEqual(new Date("2026-03-01"));
  });

  test("returns a single date", () => {
    expect(earliestDate([new Date("2026-06-01")])).toEqual(new Date("2026-06-01"));
  });
});

describe("latestDate", () => {
  test("returns the latest of the dates", () => {
    expect(
      latestDate([new Date("2026-06-01"), new Date("2026-12-31"), new Date("2026-03-01")]),
    ).toEqual(new Date("2026-12-31"));
  });

  test("returns a single date", () => {
    expect(latestDate([new Date("2026-06-01")])).toEqual(new Date("2026-06-01"));
  });
});
