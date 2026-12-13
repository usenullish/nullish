import { describe, expect, test } from "bun:test";
import { AnnualMaxSalaryService } from "../../../../../src/jobs/workers/draft-payslips/_services/annual-max-salary.service";

const chf = (amount: number): bigint => BigInt(amount) * 100n;

const service = AnnualMaxSalaryService.create();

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
  issuedPayslips?: { salary: number; base: number }[];
}): { base: bigint } =>
  service.__computeBaseForTestOnly__({
    salary: chf(salary),
    annualMaxSalary: chf(148_200),
    payslip: {
      startOn: new Date(startOn),
      endOn: new Date(endOn),
      employmentStartOn: new Date(employmentStartOn),
    },
    issuedPayslips: issuedPayslips.map(({ salary, base }) => ({
      base: chf(salary),
      unemploymentInsuranceBase: chf(base),
    })),
  });

describe("AnnualMaxSalaryService", () => {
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
