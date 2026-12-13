import { describe, expect, test } from "bun:test";
import type { Nullable } from "@usenullish/nullish-common";
import { ContributionPayer, StatutoryContribution } from "@usenullish/nullish-schema/db";
import {
  computeBaseUpToMaxSalary,
  splitAnnualMaxSalaryContributions,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/annual-max-salary";

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };
const organizationId = crypto.randomUUID();

const chf = (amount: number): bigint => BigInt(amount) * 100n;

const employmentId = crypto.randomUUID();

const baseOf = ({
  salary,
  employmentStartOn = "2025-01-01",
  startOn,
  endOn,
  issuedPayslips = [],
}: {
  salary: number;
  employmentStartOn?: string;
  startOn: string;
  endOn: string;
  issuedPayslips?: {
    salary: number;
    base: number;
    employmentId?: string;
    paysUnemploymentInsurance?: boolean;
  }[];
}): { base: bigint } =>
  computeBaseUpToMaxSalary({
    salary: chf(salary),
    annualMaxSalary: chf(148_200),
    payslip: {
      employmentId,
      startOn: new Date(startOn),
      endOn: new Date(endOn),
      employmentStartOn: new Date(employmentStartOn),
    },
    issuedPayslips: issuedPayslips.map(
      ({
        salary,
        base,
        employmentId: issuedEmploymentId = employmentId,
        paysUnemploymentInsurance = true,
      }) => ({
        employmentId: issuedEmploymentId,
        bases: {
          lines: chf(salary),
          socialSecurity: chf(salary),
          unemploymentInsurance: chf(base),
        },
        paysUnemploymentInsurance,
      }),
    ),
  });

describe("annual max salary helpers", () => {
  describe("splitAnnualMaxSalaryContributions", () => {
    const contribution = ({ annualMaxSalary }: { annualMaxSalary: Nullable<bigint> }) => ({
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
        annualMaxSalary,
        smallSalaryAnnualLimit: null,
      },
      base: 600_000n,
      hasRetireeExemption: false,
      hasSmallSalaryExemption: false,
    });

    test("returns nothing without contributions", () => {
      expect(splitAnnualMaxSalaryContributions({ contributions: [] })).toEqual([[], []]);
    });

    test("keeps a contribution of a rate without a yearly maximum salary as it is", () => {
      const ahv = contribution({ annualMaxSalary: null });

      expect(splitAnnualMaxSalaryContributions({ contributions: [ahv] })).toEqual([[ahv], []]);
    });

    test("puts a contribution of a rate with a yearly maximum salary apart with its maximum", () => {
      const alv = contribution({ annualMaxSalary: 14_820_000n });

      expect(splitAnnualMaxSalaryContributions({ contributions: [alv] })).toEqual([
        [],
        [{ contribution: alv, annualMaxSalary: 14_820_000n }],
      ]);
    });

    test("splits the contributions of a payslip", () => {
      const ahv = contribution({ annualMaxSalary: null });
      const alv = contribution({ annualMaxSalary: 14_820_000n });

      expect(splitAnnualMaxSalaryContributions({ contributions: [ahv, alv] })).toEqual([
        [ahv],
        [{ contribution: alv, annualMaxSalary: 14_820_000n }],
      ]);
    });
  });

  describe("computeBaseUpToMaxSalary", () => {
    test("keeps a salary under the maximum", () => {
      expect(baseOf({ salary: 10_000, startOn: "2026-01-01", endOn: "2026-01-31" })).toEqual({
        base: chf(10_000),
      });
    });

    test("caps a salary above the maximum of the month", () => {
      expect(baseOf({ salary: 20_000, startOn: "2026-01-01", endOn: "2026-01-31" })).toEqual({
        base: chf(12_350),
      });
    });

    test("keeps capping while the cumulated salary stays above the cumulated maximum", () => {
      expect(
        baseOf({
          salary: 10_000,
          startOn: "2026-02-01",
          endOn: "2026-02-28",
          issuedPayslips: [{ salary: 20_000, base: 12_350 }],
        }),
      ).toEqual({ base: chf(12_350) });
    });

    test("catches up a salary capped in an earlier month once the cumulated salary is under the cumulated maximum", () => {
      expect(
        baseOf({
          salary: 5_000,
          startOn: "2026-03-01",
          endOn: "2026-03-31",
          issuedPayslips: [
            { salary: 20_000, base: 12_350 },
            { salary: 10_000, base: 12_350 },
          ],
        }),
      ).toEqual({ base: chf(10_300) });
    });

    test("prorates the maximum by the days employed in the month of the entry", () => {
      expect(
        baseOf({
          salary: 10_000,
          employmentStartOn: "2026-03-15",
          startOn: "2026-03-15",
          endOn: "2026-03-31",
        }),
      ).toEqual({ base: 658_667n });
    });

    test("counts the maximum from 1 January for an employment that started the year before", () => {
      expect(
        baseOf({
          salary: 40_000,
          employmentStartOn: "2025-06-01",
          startOn: "2026-03-01",
          endOn: "2026-03-31",
        }),
      ).toEqual({ base: chf(37_050) });
    });

    test("skips the payslips of another employment", () => {
      expect(
        baseOf({
          salary: 10_000,
          startOn: "2026-02-01",
          endOn: "2026-02-28",
          issuedPayslips: [{ salary: 20_000, base: 12_350, employmentId: crypto.randomUUID() }],
        }),
      ).toEqual({ base: chf(10_000) });
    });

    test("skips the payslips without the ALV", () => {
      expect(
        baseOf({
          salary: 10_000,
          startOn: "2026-02-01",
          endOn: "2026-02-28",
          issuedPayslips: [{ salary: 20_000, base: 0, paysUnemploymentInsurance: false }],
        }),
      ).toEqual({ base: chf(10_000) });
    });

    // AHV/IV Merkblatt 2.08 Beiträge an die Arbeitslosenversicherung, Ziffer 4
    test("caps the salary from 15 April to 29 December at CHF 104,975", () => {
      expect(
        baseOf({
          salary: 26_200,
          employmentStartOn: "2026-04-15",
          startOn: "2026-12-01",
          endOn: "2026-12-29",
          issuedPayslips: [{ salary: 90_000, base: 90_000 }],
        }),
      ).toEqual({ base: chf(14_975) });
    });
  });
});
