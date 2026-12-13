import { describe, expect, test } from "bun:test";
import type { Nullable } from "@usenullish/nullish-common";
import { ContributionPayer, OrganizationContribution } from "@usenullish/nullish-schema/db";
import {
  computeBaseWithinSalaryRange,
  splitContributions,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/salary-range";

const chf = (amount: number): bigint => BigInt(amount) * 100n;

const baseOf = ({
  salary,
  annualMinSalary = null,
  annualMaxSalary = null,
  employmentStartOn = "2025-01-01",
  startOn,
  endOn,
  issued = { lines: 0, contribution: 0 },
}: {
  salary: number;
  annualMinSalary?: Nullable<number>;
  annualMaxSalary?: Nullable<number>;
  employmentStartOn?: string;
  startOn: string;
  endOn: string;
  issued?: { lines: number; contribution: number };
}): { base: bigint } =>
  computeBaseWithinSalaryRange({
    salary: chf(salary),
    rate: {
      annualMinSalary: annualMinSalary === null ? null : chf(annualMinSalary),
      annualMaxSalary: annualMaxSalary === null ? null : chf(annualMaxSalary),
    },
    payslip: {
      startOn: new Date(startOn),
      endOn: new Date(endOn),
      employmentStartOn: new Date(employmentStartOn),
    },
    issuedBases: { lines: chf(issued.lines), contribution: chf(issued.contribution) },
  });

describe("salary range helpers", () => {
  describe("computeBaseWithinSalaryRange", () => {
    test("keeps the salary without minimum and maximum", () => {
      expect(baseOf({ salary: 10_000, startOn: "2026-01-01", endOn: "2026-01-31" })).toEqual({
        base: chf(10_000),
      });
    });

    test("caps the salary above the maximum of the month", () => {
      expect(
        baseOf({
          salary: 30_000,
          annualMaxSalary: 148_200,
          startOn: "2026-01-01",
          endOn: "2026-01-31",
        }),
      ).toEqual({ base: chf(12_350) });
    });

    test("charges only the salary above the minimum of the month", () => {
      expect(
        baseOf({
          salary: 10_000,
          annualMinSalary: 99_000,
          annualMaxSalary: 300_000,
          startOn: "2026-01-01",
          endOn: "2026-01-31",
        }),
      ).toEqual({ base: chf(1_750) });
    });

    test("charges nothing under the minimum of the month", () => {
      expect(
        baseOf({
          salary: 5_000,
          annualMinSalary: 99_000,
          startOn: "2026-01-01",
          endOn: "2026-01-31",
        }),
      ).toEqual({ base: 0n });
    });

    test("charges the part above the minimum once the cumulated salary goes over it", () => {
      expect(
        baseOf({
          salary: 10_000,
          annualMinSalary: 99_000,
          startOn: "2026-03-01",
          endOn: "2026-03-31",
          issued: { lines: 15_000, contribution: 0 },
        }),
      ).toEqual({ base: chf(250) });
    });

    test("subtracts what the earlier payslips were charged", () => {
      expect(
        baseOf({
          salary: 10_000,
          annualMinSalary: 99_000,
          annualMaxSalary: 300_000,
          startOn: "2026-12-01",
          endOn: "2026-12-31",
          issued: { lines: 110_000, contribution: 19_250 },
        }),
      ).toEqual({ base: chf(1_750) });
    });

    test("prorates the minimum from the start of the employment", () => {
      expect(
        baseOf({
          salary: 5_000,
          annualMinSalary: 99_000,
          employmentStartOn: "2026-03-15",
          startOn: "2026-03-15",
          endOn: "2026-03-31",
        }),
      ).toEqual({ base: chf(600) });
    });
  });

  describe("splitContributions", () => {
    const contributionWith = ({
      annualMinSalary = null,
      annualMaxSalary = null,
    }: {
      annualMinSalary?: Nullable<bigint>;
      annualMaxSalary?: Nullable<bigint>;
    }) => ({
      organizationId: crypto.randomUUID(),
      payslip: {
        id: crypto.randomUUID(),
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
        employmentStartOn: new Date("2025-01-01"),
      },
      rate: {
        id: crypto.randomUUID(),
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
        payer: ContributionPayer.EMPLOYER,
        annualMinSalary,
        annualMaxSalary,
      },
      base: chf(10_000),
    });

    test("keeps a contribution without minimum and maximum as it is", () => {
      const contribution = contributionWith({});

      expect(splitContributions({ contributions: [contribution] })).toEqual([[contribution], []]);
    });

    test("returns a contribution with a minimum or a maximum to apply the salary range", () => {
      const withMin = contributionWith({ annualMinSalary: chf(99_000) });
      const withMax = contributionWith({ annualMaxSalary: chf(300_000) });

      expect(splitContributions({ contributions: [withMin, withMax] })).toEqual([
        [],
        [withMin, withMax],
      ]);
    });
  });
});
