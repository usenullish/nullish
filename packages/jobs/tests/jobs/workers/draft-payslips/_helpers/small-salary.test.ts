import { describe, expect, test } from "bun:test";
import type { Nullable } from "@usenullish/nullish-common";
import { ContributionPayer, StatutoryContribution } from "@usenullish/nullish-schema/db";
import {
  computeBaseOverLimit,
  splitSmallSalaryContributions,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/small-salary";

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };
const organizationId = crypto.randomUUID();

const chf = (amount: number): bigint => BigInt(amount) * 100n;

const baseOf = ({
  contribution = StatutoryContribution.SOCIAL_SECURITY,
  base,
  issuedPayslips = [],
}: {
  contribution?: StatutoryContribution;
  base: number;
  issuedPayslips?: { base: number; socialSecurityBase: number }[];
}) =>
  computeBaseOverLimit({
    contribution,
    base: chf(base),
    smallSalaryAnnualLimit: chf(2_500),
    issuedPayslips: issuedPayslips.map(({ base, socialSecurityBase }) => ({
      employmentId: crypto.randomUUID(),
      bases: {
        lines: chf(base),
        socialSecurity: chf(socialSecurityBase),
        unemploymentInsurance: 0n,
      },
      paysUnemploymentInsurance: true,
    })),
  });

describe("small salary helpers", () => {
  describe("splitSmallSalaryContributions", () => {
    const contribution = ({
      hasSmallSalaryExemption,
      smallSalaryAnnualLimit,
    }: {
      hasSmallSalaryExemption: boolean;
      smallSalaryAnnualLimit: Nullable<bigint>;
    }) => ({
      organizationId,
      payslip: {
        id: crypto.randomUUID(),
        employmentId: crypto.randomUUID(),
        employeeId: crypto.randomUUID(),
        ...march,
        employmentStartOn: march.startOn,
      },
      rate: {
        id: crypto.randomUUID(),
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
        retireeAnnualExemption: null,
        annualMaxSalary: null,
        smallSalaryAnnualLimit,
      },
      base: 100_000n,
      hasRetireeExemption: false,
      hasSmallSalaryExemption,
    });

    test("returns nothing without contributions", () => {
      expect(splitSmallSalaryContributions({ contributions: [] })).toEqual([[], []]);
    });

    test("keeps a contribution without the small salary exemption as it is", () => {
      const ahv = contribution({
        hasSmallSalaryExemption: false,
        smallSalaryAnnualLimit: 250_000n,
      });

      expect(splitSmallSalaryContributions({ contributions: [ahv] })).toEqual([[ahv], []]);
    });

    test("puts a contribution with the small salary exemption apart with its yearly limit", () => {
      const ahv = contribution({ hasSmallSalaryExemption: true, smallSalaryAnnualLimit: 250_000n });

      expect(splitSmallSalaryContributions({ contributions: [ahv] })).toEqual([
        [],
        [{ contribution: ahv, smallSalaryAnnualLimit: 250_000n }],
      ]);
    });

    test("keeps a contribution of a rate without a yearly limit as it is", () => {
      const ahv = contribution({ hasSmallSalaryExemption: true, smallSalaryAnnualLimit: null });

      expect(splitSmallSalaryContributions({ contributions: [ahv] })).toEqual([[ahv], []]);
    });
  });

  describe("computeBaseOverLimit", () => {
    test("charges nothing on a salary of the year under the limit", () => {
      expect(baseOf({ base: 1_000 })).toEqual({ type: "exempted" });
    });

    test("charges nothing on a salary of the year at the limit", () => {
      expect(
        baseOf({ base: 500, issuedPayslips: [{ base: 2_000, socialSecurityBase: 0 }] }),
      ).toEqual({ type: "exempted" });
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
});
