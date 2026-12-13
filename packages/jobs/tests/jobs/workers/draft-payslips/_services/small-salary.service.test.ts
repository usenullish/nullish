import { describe, expect, test } from "bun:test";
import { StatutoryContribution } from "@usenullish/nullish-schema/db";
import { SmallSalaryService } from "../../../../../src/jobs/workers/draft-payslips/_services/small-salary.service";

const chf = (amount: number): bigint => BigInt(amount) * 100n;

const service = SmallSalaryService.create();

const baseOf = ({
  contribution = StatutoryContribution.SOCIAL_SECURITY,
  base,
  issuedPayslips = [],
}: {
  contribution?: StatutoryContribution;
  base: number;
  issuedPayslips?: { base: number; socialSecurityBase: number }[];
}) =>
  service.__computeBaseForTest__({
    contribution,
    base: chf(base),
    smallSalaryAnnualLimit: chf(2_500),
    issuedPayslips: issuedPayslips.map(({ base, socialSecurityBase }) => ({
      base: chf(base),
      socialSecurityBase: chf(socialSecurityBase),
    })),
  });

describe("SmallSalaryService", () => {
  test("charges nothing on a salary of the year under the limit", () => {
    expect(baseOf({ base: 1_000 })).toEqual({ type: "exempted" });
  });

  test("charges nothing on a salary of the year at the limit", () => {
    expect(baseOf({ base: 500, issuedPayslips: [{ base: 2_000, socialSecurityBase: 0 }] })).toEqual(
      { type: "exempted" },
    );
  });

  test("charges a salary above the limit", () => {
    expect(baseOf({ base: 3_000 })).toEqual({ type: "owed", base: chf(3_000) });
  });

  test("catches up the AHV/IV/EO of the year in the month the salary goes above the limit", () => {
    expect(
      baseOf({ base: 1_000, issuedPayslips: [{ base: 2_000, socialSecurityBase: 0 }] }),
    ).toEqual({ type: "owed", base: chf(3_000) });
  });

  test("charges only the salary of the month once the year is above the limit", () => {
    expect(
      baseOf({
        base: 1_000,
        issuedPayslips: [
          { base: 2_000, socialSecurityBase: 0 },
          { base: 1_000, socialSecurityBase: 3_000 },
        ],
      }),
    ).toEqual({ type: "owed", base: chf(1_000) });
  });

  test("keeps the base of the ALV in the month the salary goes above the limit", () => {
    expect(
      baseOf({
        contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        base: 1_000,
        issuedPayslips: [{ base: 2_000, socialSecurityBase: 0 }],
      }),
    ).toEqual({ type: "owed", base: chf(1_000) });
  });
});
