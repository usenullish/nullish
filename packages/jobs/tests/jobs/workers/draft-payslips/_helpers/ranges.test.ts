import { describe, expect, test } from "bun:test";
import { overlap } from "../../../../../src/jobs/workers/draft-payslips/_helpers/ranges";

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const overlapMarch = ({ startOn, endOn }: { startOn: string; endOn: string | null }) =>
  overlap({
    range: march,
    other: { startOn: new Date(startOn), endOn: endOn === null ? null : new Date(endOn) },
  });

describe("overlap", () => {
  test("returns the whole range for another range without end starting before", () => {
    expect(overlapMarch({ startOn: "2025-01-01", endOn: null })).toEqual(march);
  });

  test("starts on the other start during the range", () => {
    expect(overlapMarch({ startOn: "2026-03-15", endOn: null })).toEqual({
      startOn: new Date("2026-03-15"),
      endOn: new Date("2026-03-31"),
    });
  });

  test("ends on the other end during the range", () => {
    expect(overlapMarch({ startOn: "2025-01-01", endOn: "2026-03-10" })).toEqual({
      startOn: new Date("2026-03-01"),
      endOn: new Date("2026-03-10"),
    });
  });

  test("starts and ends with the other range within the range", () => {
    expect(overlapMarch({ startOn: "2026-03-10", endOn: "2026-03-20" })).toEqual({
      startOn: new Date("2026-03-10"),
      endOn: new Date("2026-03-20"),
    });
  });

  test("ends with the range for another range ending after", () => {
    expect(overlapMarch({ startOn: "2025-01-01", endOn: "2026-06-30" })).toEqual(march);
  });

  test("returns a single day when the other range starts on the last day", () => {
    expect(overlapMarch({ startOn: "2026-03-31", endOn: null })).toEqual({
      startOn: new Date("2026-03-31"),
      endOn: new Date("2026-03-31"),
    });
  });

  test("returns a single day when the other range ends on the first day", () => {
    expect(overlapMarch({ startOn: "2026-01-01", endOn: "2026-03-01" })).toEqual({
      startOn: new Date("2026-03-01"),
      endOn: new Date("2026-03-01"),
    });
  });

  test("returns none for another range ending before", () => {
    expect(overlapMarch({ startOn: "2026-01-01", endOn: "2026-02-28" })).toBeUndefined();
  });

  test("returns none for another range starting after", () => {
    expect(overlapMarch({ startOn: "2026-04-01", endOn: null })).toBeUndefined();
  });
});
