import { describe, expect, test } from "bun:test";
import { employmentDatesInYear } from "../../../src/payroll/_helpers/_declaration";

const YEAR = 2026;

describe("payroll/_helpers/_declaration", () => {
  describe("employmentDatesInYear", () => {
    test("returns the whole year for an employment running before and after it", () => {
      expect(
        employmentDatesInYear({
          employment: { startOn: new Date("2020-05-01"), endOn: new Date("2028-03-31") },
          year: YEAR,
        }),
      ).toEqual({ startOn: new Date("2026-01-01"), endOn: new Date("2026-12-31") });
    });

    test("returns the end of the year for an employment without an end", () => {
      expect(
        employmentDatesInYear({
          employment: { startOn: new Date("2026-03-15"), endOn: null },
          year: YEAR,
        }),
      ).toEqual({ startOn: new Date("2026-03-15"), endOn: new Date("2026-12-31") });
    });

    test("returns the days of an employment within the year", () => {
      const employment = { startOn: new Date("2026-03-15"), endOn: new Date("2026-09-30") };

      expect(employmentDatesInYear({ employment, year: YEAR })).toEqual(employment);
    });
  });
});
