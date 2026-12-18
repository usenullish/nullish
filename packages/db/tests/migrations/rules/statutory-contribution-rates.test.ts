import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { and, eq, lt } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { ContributionPayer, StatutoryContribution } from "@usenullish/nullish-schema/db";
import { causeMessage, resetDb, statutoryContributionRates } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("statutory contribution rates", () => {
  const rateOf = async ({
    contribution,
    startOn,
  }: {
    contribution: StatutoryContribution;
    startOn: Date;
  }) => {
    const [row] = await db
      .select()
      .from(statutoryContributionRates)
      .where(
        and(
          eq(statutoryContributionRates.contribution, contribution),
          eq(statutoryContributionRates.startOn, startOn),
        ),
      );

    return row;
  };

  const insertRate = (values: Partial<typeof statutoryContributionRates.$inferInsert>) =>
    db
      .insert(statutoryContributionRates)
      .values({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        startOn: new Date("2020-01-01"),
        endOn: new Date("2020-12-31"),
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
        rate: 5.275,
        currency: "CHF",
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof statutoryContributionRates.$inferInsert>) =>
    insertRate(values).catch((e: unknown) => e);

  beforeAll(async () => {
    await resetDb(db);
  });

  afterAll(async () => {
    await db
      .delete(statutoryContributionRates)
      .where(
        and(
          eq(statutoryContributionRates.contribution, StatutoryContribution.SOCIAL_SECURITY),
          lt(statutoryContributionRates.startOn, new Date("2021-01-01")),
        ),
      );
    await resetDb(db);
    await client.close();
  });

  describe("seed", () => {
    test("seeds the social security of 5.3 % for the employee and the employer with CHF 16,800 exempt for the retirees and CHF 2,300 small salaries until 2024", async () => {
      const row = await rateOf({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        startOn: new Date("2021-01-01"),
      });

      expect(row?.endOn).toEqual(new Date("2024-12-31"));
      expect(row?.payer).toBe(ContributionPayer.EMPLOYEE_AND_EMPLOYER);
      expect(row?.rate).toBe(5.3);
      expect(row?.currency).toBe("CHF");
      expect(row?.annualMaxSalary).toBeNull();
      expect(row?.retireeAnnualExemption).toBe(1680000n);
      expect(row?.smallSalaryAnnualLimit).toBe(230000n);
    });

    test("seeds the social security with CHF 2,500 small salaries since 2025", async () => {
      const row = await rateOf({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        startOn: new Date("2025-01-01"),
      });

      expect(row?.endOn).toBeNull();
      expect(row?.rate).toBe(5.3);
      expect(row?.currency).toBe("CHF");
      expect(row?.retireeAnnualExemption).toBe(1680000n);
      expect(row?.smallSalaryAnnualLimit).toBe(250000n);
    });

    test("seeds the unemployment insurance of 1.1 % up to CHF 148,200 with CHF 2,300 small salaries until 2024", async () => {
      const row = await rateOf({
        contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        startOn: new Date("2016-01-01"),
      });

      expect(row?.endOn).toEqual(new Date("2024-12-31"));
      expect(row?.payer).toBe(ContributionPayer.EMPLOYEE_AND_EMPLOYER);
      expect(row?.rate).toBe(1.1);
      expect(row?.currency).toBe("CHF");
      expect(row?.annualMaxSalary).toBe(14820000n);
      expect(row?.retireeAnnualExemption).toBeNull();
      expect(row?.smallSalaryAnnualLimit).toBe(230000n);
    });

    test("seeds the unemployment insurance with CHF 2,500 small salaries since 2025", async () => {
      const row = await rateOf({
        contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        startOn: new Date("2025-01-01"),
      });

      expect(row?.endOn).toBeNull();
      expect(row?.rate).toBe(1.1);
      expect(row?.currency).toBe("CHF");
      expect(row?.annualMaxSalary).toBe(14820000n);
      expect(row?.smallSalaryAnnualLimit).toBe(250000n);
    });
  });

  describe("statutory_contribution_rates_no_overlap", () => {
    test("rejects a rate starting while the seeded one runs", async () => {
      expect(
        causeMessage(await errorOf({ startOn: new Date("2027-01-01"), endOn: null })),
      ).toContain("statutory_contribution_rates_no_overlap");
    });

    test("rejects a rate of the employer while a rate of the employee and the employer runs", async () => {
      expect(
        causeMessage(
          await errorOf({
            payer: ContributionPayer.EMPLOYER,
            startOn: new Date("2027-01-01"),
            endOn: null,
          }),
        ),
      ).toContain("statutory_contribution_rates_no_overlap");
    });

    test("accepts a past rate ending before the seeded one starts", async () => {
      const [row] = await insertRate({});

      expect(row?.rate).toBe(5.275);
    });
  });

  describe("checks", () => {
    test("rejects a rate ending before it starts", async () => {
      expect(
        causeMessage(
          await errorOf({ startOn: new Date("2019-01-01"), endOn: new Date("2018-12-31") }),
        ),
      ).toContain("statutory_contribution_rates_end_after_start");
    });

    test("rejects a negative rate", async () => {
      expect(
        causeMessage(
          await errorOf({
            startOn: new Date("2018-01-01"),
            endOn: new Date("2018-12-31"),
            rate: -1,
          }),
        ),
      ).toContain("statutory_contribution_rates_rate_non_negative");
    });

    test("rejects a retiree exemption of zero", async () => {
      expect(
        causeMessage(
          await errorOf({
            startOn: new Date("2017-01-01"),
            endOn: new Date("2017-12-31"),
            retireeAnnualExemption: 0n,
          }),
        ),
      ).toContain("statutory_contribution_rates_retiree_annual_exemption_positive");
    });

    test("rejects a maximum salary of zero", async () => {
      expect(
        causeMessage(
          await errorOf({
            startOn: new Date("2017-01-01"),
            endOn: new Date("2017-12-31"),
            annualMaxSalary: 0n,
          }),
        ),
      ).toContain("statutory_contribution_rates_annual_max_salary_positive");
    });

    test("rejects a small salary limit of zero", async () => {
      expect(
        causeMessage(
          await errorOf({
            startOn: new Date("2017-01-01"),
            endOn: new Date("2017-12-31"),
            smallSalaryAnnualLimit: 0n,
          }),
        ),
      ).toContain("statutory_contribution_rates_small_salary_annual_limit_positive");
    });
  });
});
