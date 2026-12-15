import { describe, expect, test } from "bun:test";
import { SystemAccountPurpose } from "@usenullish/nullish-schema/db";
import { buildPayrollClearingPostings } from "../../../../../src/jobs/workers/issue-payslips/_helpers/pay-postings";

describe("buildPayrollClearingPostings", () => {
  const systemAccounts = Object.values(SystemAccountPurpose).map((purpose) => ({
    purpose,
    accountId: purpose,
  }));

  test("credits the amount to pay to the payroll clearing account", () => {
    expect(
      buildPayrollClearingPostings({
        toPay: [{ currency: "CHF", exchangeRate: 1, amount: 561_600n }],
        systemAccounts,
      }),
    ).toEqual([
      {
        accountId: SystemAccountPurpose.PAYROLL_CLEARING,
        currency: "CHF",
        exchangeRate: 1,
        debit: 0n,
        credit: 561_600n,
      },
    ]);
  });

  test("credits the amount to pay of each currency apart", () => {
    expect(
      buildPayrollClearingPostings({
        toPay: [
          { currency: "CHF", exchangeRate: 1, amount: 561_600n },
          { currency: "EUR", exchangeRate: 0.9302, amount: 561_600n },
        ],
        systemAccounts,
      }),
    ).toEqual([
      {
        accountId: SystemAccountPurpose.PAYROLL_CLEARING,
        currency: "CHF",
        exchangeRate: 1,
        debit: 0n,
        credit: 561_600n,
      },
      {
        accountId: SystemAccountPurpose.PAYROLL_CLEARING,
        currency: "EUR",
        exchangeRate: 0.9302,
        debit: 0n,
        credit: 561_600n,
      },
    ]);
  });

  test("debits a negative amount to pay", () => {
    expect(
      buildPayrollClearingPostings({
        toPay: [{ currency: "CHF", exchangeRate: 1, amount: -5_000n }],
        systemAccounts,
      }),
    ).toEqual([
      {
        accountId: SystemAccountPurpose.PAYROLL_CLEARING,
        currency: "CHF",
        exchangeRate: 1,
        debit: 5_000n,
        credit: 0n,
      },
    ]);
  });

  test("throws without a payroll clearing account", () => {
    expect(() =>
      buildPayrollClearingPostings({
        toPay: [{ currency: "CHF", exchangeRate: 1, amount: 561_600n }],
        systemAccounts: systemAccounts.filter(
          ({ purpose }) => purpose !== SystemAccountPurpose.PAYROLL_CLEARING,
        ),
      }),
    ).toThrow();
  });
});
