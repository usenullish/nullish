import { describe, expect, test } from "bun:test";
import type { Nullable } from "@usenullish/nullish-common";
import { RetireeExemptionService } from "../../../../../src/jobs/workers/draft-payslips/_services/retiree-exemption.service";

const chf = (amount: number): bigint => BigInt(amount) * 100n;

const service = RetireeExemptionService.create();

type Month = { month: string; salary: number; base: number };

const endOfMonth = (month: string): Date => {
  const startOn = new Date(`${month}-01`);
  return new Date(Date.UTC(startOn.getUTCFullYear(), startOn.getUTCMonth() + 1, 0));
};

const baseOf = ({
  retiresOn,
  employment,
  months,
  index,
}: {
  retiresOn: string;
  employment: { startOn: string; endOn: Nullable<string> };
  months: Month[];
  index: number;
}): { base: bigint } => {
  const month = months[index];

  return service.__computeBaseForTestOnly__({
    salary: chf(month?.salary ?? 0),
    annualExemption: chf(16_800),
    retiresOn: new Date(retiresOn),
    payslip: { startOn: new Date(`${month?.month}-01`), endOn: endOfMonth(month?.month ?? "") },
    issuedPayslips: months.slice(0, index).map(({ salary, base }) => ({
      employmentId: crypto.randomUUID(),
      bases: { lines: chf(salary), socialSecurity: chf(base), unemploymentInsurance: 0n },
      paysUnemploymentInsurance: false,
      hasRetireeExemption: true,
    })),
    employments: [
      {
        startOn: new Date(employment.startOn),
        endOn: employment.endOn === null ? null : new Date(employment.endOn),
      },
    ],
  });
};

describe("RetireeExemptionService", () => {
  // Swissdec ELM 6.0.1, Kap. 8.1.5 AHV-Rentenbezüger, Beispiel 1
  describe("example 1: a salary that varies, retired on 10 June", () => {
    const months: Month[] = [
      { month: "2026-07", salary: 2_000, base: 600 },
      { month: "2026-08", salary: 500, base: -600 },
      { month: "2026-09", salary: 3_000, base: 1_300 },
      { month: "2026-10", salary: 500, base: -900 },
      { month: "2026-11", salary: 500, base: -400 },
      { month: "2026-12", salary: 3_000, base: 1_100 },
    ];

    test.each(months.map((month, index) => ({ ...month, index })))(
      "returns $base for $month",
      ({ base, index }) => {
        expect(
          baseOf({
            retiresOn: "2026-06-10",
            employment: { startOn: "2026-06-01", endOn: null },
            months,
            index,
          }),
        ).toEqual({ base: chf(base) });
      },
    );
  });

  // Swissdec ELM 6.0.1, Kap. 8.1.5 AHV-Rentenbezüger, Beispiel 2
  describe("example 2: an entry and an exit during the year, with a month without salary", () => {
    const months: Month[] = [
      { month: "2026-01", salary: 500, base: 0 },
      { month: "2026-02", salary: 800, base: 0 },
      { month: "2026-03", salary: 1_200, base: 0 },
      { month: "2026-04", salary: 3_000, base: 0 },
      { month: "2026-05", salary: 3_000, base: 1_500 },
      { month: "2026-06", salary: 800, base: -600 },
      { month: "2026-07", salary: 0, base: -900 },
      { month: "2026-08", salary: 1_200, base: 0 },
      { month: "2026-09", salary: 2_000, base: 0 },
      { month: "2026-10", salary: 2_000, base: 500 },
    ];

    test.each(months.map((month, index) => ({ ...month, index })))(
      "returns $base for $month",
      ({ base, index }) => {
        expect(
          baseOf({
            retiresOn: "2025-03-15",
            employment: { startOn: "2026-01-11", endOn: "2026-10-08" },
            months,
            index,
          }),
        ).toEqual({ base: chf(base) });
      },
    );
  });

  // Swissdec ELM 6.0.1, Kap. 8.1.5 AHV-Rentenbezüger, Beispiel 3
  describe("example 3: a 13th salary in December, retired on 10 May", () => {
    const months: Month[] = [
      { month: "2026-06", salary: 1_320, base: 0 },
      { month: "2026-07", salary: 1_320, base: 0 },
      { month: "2026-08", salary: 1_320, base: 0 },
      { month: "2026-09", salary: 1_320, base: 0 },
      { month: "2026-10", salary: 1_320, base: 0 },
      { month: "2026-11", salary: 1_320, base: 0 },
      { month: "2026-12", salary: 2_640, base: 760 },
    ];

    test.each(months.map((month, index) => ({ ...month, index })))(
      "returns $base for $month",
      ({ base, index }) => {
        expect(
          baseOf({
            retiresOn: "2026-05-10",
            employment: { startOn: "2020-01-01", endOn: null },
            months,
            index,
          }),
        ).toEqual({ base: chf(base) });
      },
    );
  });

  describe("months employed", () => {
    test("counts a month of another employment with the same employer once", () => {
      expect(
        service.__computeBaseForTestOnly__({
          salary: chf(3_000),
          annualExemption: chf(16_800),
          retiresOn: new Date("2025-03-15"),
          payslip: { startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") },
          issuedPayslips: [],
          employments: [
            { startOn: new Date("2025-01-01"), endOn: new Date("2026-01-15") },
            { startOn: new Date("2026-01-20"), endOn: null },
          ],
        }),
      ).toEqual({ base: chf(200) });
    });

    test("counts no month between two employments", () => {
      expect(
        service.__computeBaseForTestOnly__({
          salary: chf(3_000),
          annualExemption: chf(16_800),
          retiresOn: new Date("2025-03-15"),
          payslip: { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") },
          issuedPayslips: [],
          employments: [
            { startOn: new Date("2025-01-01"), endOn: new Date("2026-01-31") },
            { startOn: new Date("2026-03-01"), endOn: null },
          ],
        }),
      ).toEqual({ base: chf(200) });
    });

    test("skips the earlier payslips without the retiree exemption", () => {
      expect(
        service.__computeBaseForTestOnly__({
          salary: chf(3_000),
          annualExemption: chf(16_800),
          retiresOn: new Date("2025-03-15"),
          payslip: { startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") },
          issuedPayslips: [
            {
              employmentId: crypto.randomUUID(),
              bases: { lines: chf(5_000), socialSecurity: chf(5_000), unemploymentInsurance: 0n },
              paysUnemploymentInsurance: true,
              hasRetireeExemption: false,
            },
          ],
          employments: [{ startOn: new Date("2025-01-01"), endOn: null }],
        }),
      ).toEqual({ base: chf(200) });
    });
  });
});
