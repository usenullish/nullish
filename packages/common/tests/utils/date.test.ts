import { describe, expect, test } from "bun:test";
import { firstDayOfYear, monthIndex } from "../../src/utils/date";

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
