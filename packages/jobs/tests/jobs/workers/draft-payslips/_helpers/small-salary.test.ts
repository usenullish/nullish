import { describe, expect, test } from "bun:test";
import { computeBaseOverLimit } from "../../../../../src/jobs/workers/draft-payslips/_helpers/small-salary";

const chf = (amount: number): bigint => BigInt(amount) * 100n;

const baseOf = ({
  base,
  issuedPayslips = [],
}: {
  base: number;
  issuedPayslips?: { base: number; socialSecurityBase: number }[];
}) =>
  computeBaseOverLimit({
    base: chf(base),
    issuedPayslips: issuedPayslips.map(({ base, socialSecurityBase }) => ({
      employmentId: crypto.randomUUID(),
      bases: {
        lines: chf(base),
        socialSecurity: chf(socialSecurityBase),
        unemploymentInsurance: 0n,
      },
      paysUnemploymentInsurance: true,
      hasRetireeExemption: false,
    })),
  });

describe("small salary helpers", () => {
  describe("computeBaseOverLimit", () => {
    test("keeps the salary of the month without earlier payslips", () => {
      expect(baseOf({ base: 3_000 })).toBe(chf(3_000));
    });

    test("catches up the AHV/IV/EO of the year in the month the salary goes above the limit", () => {
      expect(
        baseOf({ base: 1_000, issuedPayslips: [{ base: 2_000, socialSecurityBase: 0 }] }),
      ).toBe(chf(3_000));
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
      ).toBe(chf(1_000));
    });
  });
});
