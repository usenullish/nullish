import { describe, expect, test } from "bun:test";
import { WageTypeKind } from "@usenullish/nullish-schema/db";
import { buildLinePostings } from "../../../../../src/jobs/workers/issue-payslips/_helpers/line-postings";

describe("buildLinePostings", () => {
  const line = { accountId: "5000", currency: "CHF", exchangeRate: 1 };

  test("debits an earning", () => {
    expect(
      buildLinePostings({ lines: [{ ...line, kind: WageTypeKind.EARNING, amount: 600_000n }] }),
    ).toEqual([{ ...line, debit: 600_000n, credit: 0n }]);
  });

  test("credits a deduction", () => {
    expect(
      buildLinePostings({
        lines: [{ ...line, accountId: "5891", kind: WageTypeKind.DEDUCTION, amount: 30_000n }],
      }),
    ).toEqual([{ ...line, accountId: "5891", debit: 0n, credit: 30_000n }]);
  });

  test("keeps an earning and a deduction of the same account apart", () => {
    expect(
      buildLinePostings({
        lines: [
          { ...line, kind: WageTypeKind.EARNING, amount: 600_000n },
          { ...line, kind: WageTypeKind.DEDUCTION, amount: 20_000n },
        ],
      }),
    ).toEqual([
      { ...line, debit: 600_000n, credit: 0n },
      { ...line, debit: 0n, credit: 20_000n },
    ]);
  });

  test("keeps the currency and the exchange rate of the line", () => {
    expect(
      buildLinePostings({
        lines: [
          {
            ...line,
            currency: "EUR",
            exchangeRate: 0.9302,
            kind: WageTypeKind.EARNING,
            amount: 600_000n,
          },
        ],
      }),
    ).toEqual([{ ...line, currency: "EUR", exchangeRate: 0.9302, debit: 600_000n, credit: 0n }]);
  });

  test("returns no posting without lines", () => {
    expect(buildLinePostings({ lines: [] })).toEqual([]);
  });
});
