import { describe, expect, test } from "bun:test";
import { WageRecurrence } from "@usenullish/nullish-schema/db";
import type { PayslipWage } from "../../../../../src/jobs/workers/draft-payslips/_helpers/drafts";
import { lineUnitPrice } from "../../../../../src/jobs/workers/draft-payslips/_helpers/line-unit-price";

const unitPriceFor = ({
  recurrence,
  startOn,
  endOn,
}: {
  recurrence: PayslipWage["wage"]["recurrence"];
  startOn: string;
  endOn: string;
}) =>
  lineUnitPrice({
    payslipWage: {
      payslipId: crypto.randomUUID(),
      wage: {
        organizationId: crypto.randomUUID(),
        wageTypeId: crypto.randomUUID(),
        quantity: 1,
        unitPrice: 600_000n,
        recurrence,
      },
      days: { startOn: new Date(startOn), endOn: new Date(endOn) },
    },
    batchDays: 30,
  });

describe("lineUnitPrice", () => {
  test("pays a monthly wage in full for the whole month", () => {
    expect(
      unitPriceFor({
        recurrence: WageRecurrence.MONTHLY,
        startOn: "2026-03-01",
        endOn: "2026-03-31",
      }),
    ).toBe(600_000n);
  });

  test("prorates a monthly wage by its days of the month", () => {
    expect(
      unitPriceFor({
        recurrence: WageRecurrence.MONTHLY,
        startOn: "2026-03-15",
        endOn: "2026-03-31",
      }),
    ).toBe(320_000n);
  });

  test("pays a yearly wage in full for the whole year", () => {
    expect(
      unitPriceFor({
        recurrence: WageRecurrence.YEARLY,
        startOn: "2026-01-01",
        endOn: "2026-12-31",
      }),
    ).toBe(600_000n);
  });

  test("prorates a yearly wage by its days of the year", () => {
    expect(
      unitPriceFor({
        recurrence: WageRecurrence.YEARLY,
        startOn: "2026-06-01",
        endOn: "2026-12-31",
      }),
    ).toBe(350_000n);
  });

  test("prorates a yearly wage to the day of an exit during the month", () => {
    expect(
      unitPriceFor({
        recurrence: WageRecurrence.YEARLY,
        startOn: "2026-01-01",
        endOn: "2026-03-15",
      }),
    ).toBe(125_000n);
  });

  test("pays a one-time wage in full", () => {
    expect(
      unitPriceFor({
        recurrence: WageRecurrence.ONE_TIME,
        startOn: "2026-03-15",
        endOn: "2026-03-15",
      }),
    ).toBe(600_000n);
  });
});
