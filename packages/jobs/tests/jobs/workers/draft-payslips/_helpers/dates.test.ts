import { describe, expect, test } from "bun:test";
import {
  payslipDates,
  wageDates,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/dates";

const batch = {
  id: "batch",
  organizationId: "organization",
  startOn: new Date("2026-03-01"),
  endOn: new Date("2026-03-31"),
} as Parameters<typeof payslipDates>[0]["batch"];

const payslip = {
  startOn: new Date("2026-03-01"),
  endOn: new Date("2026-03-31"),
} as Parameters<typeof wageDates>[0]["payslip"];

describe("payslipDates", () => {
  test("covers the whole batch for an employee working all month", () => {
    expect(
      payslipDates({ batch, employment: { startOn: new Date("2025-01-01"), endOn: null } }),
    ).toEqual({ startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") });
  });

  test("starts on the entry during the month", () => {
    expect(
      payslipDates({ batch, employment: { startOn: new Date("2026-03-15"), endOn: null } }),
    ).toEqual({ startOn: new Date("2026-03-15"), endOn: new Date("2026-03-31") });
  });

  test("ends on the exit during the month", () => {
    expect(
      payslipDates({
        batch,
        employment: { startOn: new Date("2025-01-01"), endOn: new Date("2026-03-10") },
      }),
    ).toEqual({ startOn: new Date("2026-03-01"), endOn: new Date("2026-03-10") });
  });

  test("starts and ends during the month", () => {
    expect(
      payslipDates({
        batch,
        employment: { startOn: new Date("2026-03-05"), endOn: new Date("2026-03-20") },
      }),
    ).toEqual({ startOn: new Date("2026-03-05"), endOn: new Date("2026-03-20") });
  });

  test("ends with the batch for an exit after the month", () => {
    expect(
      payslipDates({
        batch,
        employment: { startOn: new Date("2025-01-01"), endOn: new Date("2026-06-30") },
      }),
    ).toEqual({ startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") });
  });
});

describe("wageDates", () => {
  test("covers the payslip for a wage without end", () => {
    expect(wageDates({ payslip, wage: { startOn: new Date("2025-01-01"), endOn: null } })).toEqual({
      startOn: new Date("2026-03-01"),
      endOn: new Date("2026-03-31"),
    });
  });

  test("ends on the day before a raise", () => {
    expect(
      wageDates({
        payslip,
        wage: { startOn: new Date("2025-01-01"), endOn: new Date("2026-03-19") },
      }),
    ).toEqual({ startOn: new Date("2026-03-01"), endOn: new Date("2026-03-19") });
  });

  test("starts on the raise", () => {
    expect(wageDates({ payslip, wage: { startOn: new Date("2026-03-20"), endOn: null } })).toEqual({
      startOn: new Date("2026-03-20"),
      endOn: new Date("2026-03-31"),
    });
  });
});
