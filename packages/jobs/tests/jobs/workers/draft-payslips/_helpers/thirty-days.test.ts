import { describe, expect, test } from "bun:test";
import {
  countThirtyDays,
  unitPriceProRata,
  unitPriceYearProRata,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/thirty-days";

const count = ({ startOn, endOn }: { startOn: string; endOn: string }) =>
  countThirtyDays({ startOn: new Date(startOn), endOn: new Date(endOn) });

describe("countThirtyDays", () => {
  test("counts a whole month of 31 days as 30", () => {
    expect(count({ startOn: "2026-03-01", endOn: "2026-03-31" })).toBe(30);
  });

  test("counts a whole month of 30 days as 30", () => {
    expect(count({ startOn: "2026-04-01", endOn: "2026-04-30" })).toBe(30);
  });

  test("counts February as 30", () => {
    expect(count({ startOn: "2026-02-01", endOn: "2026-02-28" })).toBe(30);
  });

  test("counts February of a leap year as 30", () => {
    expect(count({ startOn: "2028-02-01", endOn: "2028-02-29" })).toBe(30);
  });

  test("counts an entry on the 15th until the end of the month", () => {
    expect(count({ startOn: "2026-03-15", endOn: "2026-03-31" })).toBe(16);
  });

  test("counts an exit on the 10th from the start of the month", () => {
    expect(count({ startOn: "2026-03-01", endOn: "2026-03-10" })).toBe(10);
  });

  test("counts a single day", () => {
    expect(count({ startOn: "2026-03-10", endOn: "2026-03-10" })).toBe(1);
  });

  test("counts an entry on the 31st as one day", () => {
    expect(count({ startOn: "2026-03-31", endOn: "2026-03-31" })).toBe(1);
  });

  test("counts an entry on the last day of February as one day", () => {
    expect(count({ startOn: "2026-02-28", endOn: "2026-02-28" })).toBe(1);
  });

  test("counts an entry on the 29th of February of a leap year as one day", () => {
    expect(count({ startOn: "2028-02-29", endOn: "2028-02-29" })).toBe(1);
  });

  test("counts an entry on the last day of February until the 1st of March as two days", () => {
    expect(count({ startOn: "2026-02-28", endOn: "2026-03-01" })).toBe(2);
  });

  test("counts an exit on the last day of February as 30", () => {
    expect(count({ startOn: "2026-02-01", endOn: "2026-02-28" })).toBe(30);
  });

  test("counts an exit on the 27th of February as 27", () => {
    expect(count({ startOn: "2026-02-01", endOn: "2026-02-27" })).toBe(27);
  });

  test("counts an entry on the 27th of February as four days", () => {
    expect(count({ startOn: "2026-02-27", endOn: "2026-02-28" })).toBe(4);
  });

  test("counts an entry on the 31st until the 2nd of the next month as three days", () => {
    expect(count({ startOn: "2026-10-31", endOn: "2026-11-02" })).toBe(3);
  });

  test("counts an entry on the 30th of a month of 31 days until the 2nd of the next month as three days", () => {
    expect(count({ startOn: "2026-10-30", endOn: "2026-11-02" })).toBe(3);
  });

  test("counts an exit on the 29th of a month of 31 days as 29", () => {
    expect(count({ startOn: "2026-10-01", endOn: "2026-10-29" })).toBe(29);
  });

  test("counts an exit on the 30th of a month of 31 days as 30", () => {
    expect(count({ startOn: "2026-03-01", endOn: "2026-03-30" })).toBe(30);
  });

  test("counts across months as in the Swissdec example", () => {
    expect(count({ startOn: "2026-08-01", endOn: "2026-12-31" })).toBe(150);
  });
});

describe("unitPriceProRata", () => {
  test("keeps the unit price for a whole month", () => {
    expect(unitPriceProRata({ unitPrice: 600_000n, days: 30, batchDays: 30 })).toBe(600_000n);
  });

  test("prorates an entry on the 15th", () => {
    expect(unitPriceProRata({ unitPrice: 600_000n, days: 16, batchDays: 30 })).toBe(320_000n);
  });

  test("prorates an exit on the 10th", () => {
    expect(unitPriceProRata({ unitPrice: 600_000n, days: 10, batchDays: 30 })).toBe(200_000n);
  });

  test("rounds half up", () => {
    expect(unitPriceProRata({ unitPrice: 610_000n, days: 16, batchDays: 30 })).toBe(325_333n);
    expect(unitPriceProRata({ unitPrice: 5n, days: 1, batchDays: 2 })).toBe(3n);
  });

  test("keeps a unit price of zero", () => {
    expect(unitPriceProRata({ unitPrice: 0n, days: 16, batchDays: 30 })).toBe(0n);
  });
});

describe("unitPriceYearProRata", () => {
  test("keeps the unit price for a whole year", () => {
    expect(unitPriceYearProRata({ unitPrice: 600_000n, days: 360 })).toBe(600_000n);
  });

  test("prorates an entry on 1 June", () => {
    expect(unitPriceYearProRata({ unitPrice: 600_000n, days: 210 })).toBe(350_000n);
  });

  test("prorates an exit on 15 March", () => {
    expect(unitPriceYearProRata({ unitPrice: 600_000n, days: 75 })).toBe(125_000n);
  });
});
