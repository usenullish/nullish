import { describe, expect, test } from "bun:test";
import { buildPosting } from "../../../../../src/jobs/workers/issue-payslips/_helpers/_postings";

describe("buildPosting", () => {
  const posting = { accountId: "account", currency: "CHF", exchangeRate: 1 };

  test("books a positive amount as a debit", () => {
    expect(buildPosting({ ...posting, amount: 600_000n })).toEqual({
      ...posting,
      debit: 600_000n,
      credit: 0n,
    });
  });

  test("books a negative amount as a credit", () => {
    expect(buildPosting({ ...posting, amount: -600_000n })).toEqual({
      ...posting,
      debit: 0n,
      credit: 600_000n,
    });
  });

  test("books a zero amount on neither side", () => {
    expect(buildPosting({ ...posting, amount: 0n })).toEqual({ ...posting, debit: 0n, credit: 0n });
  });

  test("keeps the account, the currency and the exchange rate", () => {
    expect(
      buildPosting({ accountId: "other", currency: "EUR", exchangeRate: 0.9302, amount: 1n }),
    ).toEqual({ accountId: "other", currency: "EUR", exchangeRate: 0.9302, debit: 1n, credit: 0n });
  });
});
