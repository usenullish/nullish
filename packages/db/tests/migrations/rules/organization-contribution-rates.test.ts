import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  OrganizationContribution,
  ContributionPayer,
  LegalSex,
} from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  organizationContributionRates,
  createOrganization,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("organization contribution rates", () => {
  let organizationId: string;

  const insertRate = (values: Partial<typeof organizationContributionRates.$inferInsert>) =>
    db
      .insert(organizationContributionRates)
      .values({
        organizationId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
        legalSex: LegalSex.MALE,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYEE,
        rate: 1.05,
        annualMaxSalary: 30000000n,
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof organizationContributionRates.$inferInsert>) =>
    insertRate(values).catch((e: unknown) => e);

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
  });

  test("accepts a rate with four decimals", async () => {
    const [row] = await insertRate({ rate: 0.966 });

    expect(row?.rate).toBe(0.966);
  });

  test("accepts a supplementary accident insurance rate on the salary above the accident insurance maximum", async () => {
    const [row] = await insertRate({
      contribution: OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE,
      annualMinSalary: 14820000n,
      annualMaxSalary: 30000000n,
    });

    expect(row).toMatchObject({
      contribution: OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE,
      annualMinSalary: 14820000n,
      annualMaxSalary: 30000000n,
    });
  });

  describe("organization_contribution_rates_no_overlap", () => {
    test("rejects the same rate twice at the same time", async () => {
      await insertRate({});

      expect(causeMessage(await errorOf({ startOn: new Date("2026-07-01") }))).toContain(
        "organization_contribution_rates_no_overlap",
      );
    });

    test("rejects the same rate for everyone twice at the same time", async () => {
      await insertRate({
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        code: null,
        legalSex: null,
      });

      expect(
        causeMessage(
          await errorOf({
            contribution: OrganizationContribution.FAMILY_ALLOWANCE,
            code: null,
            legalSex: null,
          }),
        ),
      ).toContain("organization_contribution_rates_no_overlap");
    });

    test("accepts a rate for men and one for women", async () => {
      await insertRate({});

      const [row] = await insertRate({ legalSex: LegalSex.FEMALE, rate: 0.6545 });

      expect(row?.legalSex).toBe(LegalSex.FEMALE);
    });

    test("accepts a rate of the employee and one of the employer", async () => {
      await insertRate({});

      const [row] = await insertRate({ payer: ContributionPayer.EMPLOYER, rate: 0 });

      expect(row?.payer).toBe(ContributionPayer.EMPLOYER);
    });

    test("rejects a rate of the employee and the employer while a rate of the employee runs", async () => {
      await insertRate({});

      expect(
        causeMessage(await errorOf({ payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER })),
      ).toContain("organization_contribution_rates_no_overlap");
    });

    test("accepts a new rate starting the day after the previous one ends", async () => {
      await insertRate({ endOn: new Date("2026-12-31") });

      const [row] = await insertRate({ startOn: new Date("2027-01-01") });

      expect(row?.startOn).toEqual(new Date("2027-01-01"));
    });
  });

  describe("checks", () => {
    test("rejects a rate ending before it starts", async () => {
      expect(causeMessage(await errorOf({ endOn: new Date("2025-12-31") }))).toContain(
        "organization_contribution_rates_end_after_start",
      );
    });

    test("rejects a negative rate", async () => {
      expect(causeMessage(await errorOf({ rate: -1 }))).toContain(
        "organization_contribution_rates_rate_non_negative",
      );
    });

    test("rejects a negative minimum salary", async () => {
      expect(causeMessage(await errorOf({ annualMinSalary: -1n }))).toContain(
        "organization_contribution_rates_annual_min_salary_non_negative",
      );
    });

    test("rejects a maximum salary below the minimum", async () => {
      expect(
        causeMessage(await errorOf({ annualMinSalary: 9900000n, annualMaxSalary: 9000000n })),
      ).toContain("organization_contribution_rates_annual_max_salary_above_min");
    });
  });

  describe("check_organization_immutable", () => {
    test("rejects changing the organization of a rate", async () => {
      const [rate] = await insertRate({});
      const otherOrganizationId = await createOrganization(db);

      const error = await db
        .update(organizationContributionRates)
        .set({ organizationId: otherOrganizationId })
        .where(eq(organizationContributionRates.id, rate?.id ?? ""))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("organization_id cannot be changed once set");
    });
  });
});
