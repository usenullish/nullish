import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { asc, desc, sql } from "drizzle-orm";
import {
  ContributionPayer,
  DbSchema,
  LegalSex,
  OrganizationContribution,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  countContributionRateSummaries,
  listContributionRateSummaries,
} from "../../../src/payroll/_helpers/contribution-rate-summaries";
import { envDbUrl } from "@usenullish/nullish-env";
import { createOrganization, resetDb, seedUsers, TEST_USER_ID } from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payroll/_helpers/contribution-rate-summaries", () => {
  const rates = DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
  const statutoryRates =
    DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
  const adminCostRates = DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;

  const pagination = { limit: 100, offset: 0 };
  const byContribution = [asc(rates.contribution), desc(rates.id)];

  const list = (
    args: Omit<Parameters<typeof listContributionRateSummaries>[0], "tx" | "organizationId">,
  ) => db.transaction((tx) => listContributionRateSummaries({ tx, organizationId, ...args }));

  const contributions = (
    summaries: Awaited<ReturnType<typeof listContributionRateSummaries>>,
  ): string[] => summaries.map(({ rate }) => rate.contribution);

  let organizationId: string;
  let familyAllowanceId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);

    const [familyAllowance] = await db
      .insert(rates)
      .values({
        organizationId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        code: "A1",
        legalSex: LegalSex.FEMALE,
        startOn: new Date("2025-01-01"),
        endOn: new Date("2025-12-31"),
        payer: ContributionPayer.EMPLOYER,
        rate: 1.6,
        annualMinSalary: 100000n,
        annualMaxSalary: 14820000n,
      })
      .returning();
    assertNonNullish(familyAllowance);
    familyAllowanceId = familyAllowance.id;

    await db.insert(rates).values({
      organizationId,
      contribution: OrganizationContribution.SICKNESS_INSURANCE,
      startOn: new Date("2027-01-01"),
      payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
      rate: 2.1,
    });

    const otherOrganizationId = await createOrganization(db, TEST_USER_ID);

    await db.insert(rates).values({
      organizationId: otherOrganizationId,
      contribution: OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
      startOn: new Date("2026-01-01"),
      payer: ContributionPayer.EMPLOYER,
      rate: 0.5,
    });
  });

  afterEach(async () => {
    await db.execute(
      sql`DELETE FROM payroll.statutory_contribution_rates WHERE end_on < '2021-01-01';`,
    );
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("listContributionRateSummaries", () => {
    test("returns the statutory rates and the rates of the organization only", async () => {
      const result = await list({ filters: undefined, orderBy: byContribution, pagination });

      expect(contributions(result)).toEqual([
        OrganizationContribution.FAMILY_ALLOWANCE,
        OrganizationContribution.SICKNESS_INSURANCE,
        StatutoryContribution.SOCIAL_SECURITY,
        StatutoryContribution.SOCIAL_SECURITY,
        StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        StatutoryContribution.UNEMPLOYMENT_INSURANCE,
      ]);
    });

    test("returns a rate of the organization with all its fields", async () => {
      const result = await list({ filters: undefined, orderBy: byContribution, pagination });

      const summary = result.find(({ rate }) => rate.id === familyAllowanceId);

      if (summary?.type !== ContributionRateType.ORGANIZATION) {
        expect(true).toBeFalse();
        return;
      }

      expect(summary.rate).toEqual({
        id: familyAllowanceId,
        organizationId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        code: "A1",
        legalSex: LegalSex.FEMALE,
        startOn: new Date("2025-01-01"),
        endOn: new Date("2025-12-31"),
        payer: ContributionPayer.EMPLOYER,
        rate: 1.6,
        annualMinSalary: 100000n,
        annualMaxSalary: 14820000n,
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
        version: 1,
      });
    });

    test("returns a statutory rate without the fields of the organization", async () => {
      const result = await list({ filters: undefined, orderBy: byContribution, pagination });

      const summary = result.find(
        ({ rate }) =>
          rate.contribution === StatutoryContribution.SOCIAL_SECURITY &&
          rate.startOn.getTime() === new Date("2025-01-01").getTime(),
      );

      if (summary?.type !== ContributionRateType.STATUTORY) {
        expect(true).toBeFalse();
        return;
      }

      expect(summary.rate).toEqual({
        id: expect.any(String),
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        startOn: new Date("2025-01-01"),
        endOn: null,
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
        rate: 5.3,
        currency: "CHF",
        annualMaxSalary: null,
        retireeAnnualExemption: 1680000n,
        smallSalaryAnnualLimit: 250000n,
      });
    });

    test("orders both kinds of rates together by the given column", async () => {
      const result = await list({
        filters: undefined,
        orderBy: [asc(rates.startOn), desc(rates.id)],
        pagination,
      });

      expect(result.map(({ rate }) => rate.startOn)).toEqual([
        new Date("2016-01-01"),
        new Date("2021-01-01"),
        new Date("2025-01-01"),
        new Date("2025-01-01"),
        new Date("2025-01-01"),
        new Date("2027-01-01"),
      ]);
    });

    test("orders by a column only the organization's rates have, the rates without it last", async () => {
      const result = await list({
        filters: undefined,
        orderBy: [asc(rates.annualMinSalary), desc(rates.id)],
        pagination,
      });

      const [first, ...others] = result;

      expect(first?.rate.id).toBe(familyAllowanceId);
      expect(contributions(others).toSorted()).toEqual(
        [
          OrganizationContribution.SICKNESS_INSURANCE,
          StatutoryContribution.SOCIAL_SECURITY,
          StatutoryContribution.SOCIAL_SECURITY,
          StatutoryContribution.UNEMPLOYMENT_INSURANCE,
          StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        ].toSorted(),
      );
    });

    test("orders by an audit field, the statutory ones first when descending", async () => {
      const result = await list({
        filters: undefined,
        orderBy: [desc(rates.createdAt), desc(rates.id)],
        pagination,
      });

      expect(result.map(({ type }) => type)).toEqual([
        ContributionRateType.STATUTORY,
        ContributionRateType.STATUTORY,
        ContributionRateType.STATUTORY,
        ContributionRateType.STATUTORY,
        ContributionRateType.ORGANIZATION,
        ContributionRateType.ORGANIZATION,
      ]);
    });

    test("applies the limit and the offset across both kinds of rates", async () => {
      const result = await list({
        filters: undefined,
        orderBy: byContribution,
        pagination: { limit: 2, offset: 1 },
      });

      expect(contributions(result)).toEqual([
        OrganizationContribution.SICKNESS_INSURANCE,
        StatutoryContribution.SOCIAL_SECURITY,
      ]);
    });

    test("filters by a statutory contribution", async () => {
      const result = await list({
        filters: { contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE },
        orderBy: byContribution,
        pagination,
      });

      expect(contributions(result)).toEqual([
        StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        StatutoryContribution.UNEMPLOYMENT_INSURANCE,
      ]);
    });

    test("filters by a contribution of the organization", async () => {
      const result = await list({
        filters: { contribution: OrganizationContribution.SICKNESS_INSURANCE },
        orderBy: byContribution,
        pagination,
      });

      expect(contributions(result)).toEqual([OrganizationContribution.SICKNESS_INSURANCE]);
    });

    test("keeps the rates ending on endsFrom, the ongoing and the future ones", async () => {
      const result = await list({
        filters: { endsFrom: new Date("2025-12-31") },
        orderBy: byContribution,
        pagination,
      });

      expect(contributions(result)).toEqual([
        OrganizationContribution.FAMILY_ALLOWANCE,
        OrganizationContribution.SICKNESS_INSURANCE,
        StatutoryContribution.SOCIAL_SECURITY,
        StatutoryContribution.UNEMPLOYMENT_INSURANCE,
      ]);
    });

    test("leaves out the rates ended before endsFrom", async () => {
      const result = await list({
        filters: { endsFrom: new Date("2026-01-01") },
        orderBy: byContribution,
        pagination,
      });

      expect(contributions(result)).toEqual([
        OrganizationContribution.SICKNESS_INSURANCE,
        StatutoryContribution.SOCIAL_SECURITY,
        StatutoryContribution.UNEMPLOYMENT_INSURANCE,
      ]);
    });

    test("leaves out the statutory rates ended before endsFrom", async () => {
      await db.insert(statutoryRates).values({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        startOn: new Date("2016-01-01"),
        endOn: new Date("2020-12-31"),
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
        rate: 5.125,
        currency: "CHF",
      });

      const all = await list({ filters: undefined, orderBy: byContribution, pagination });
      const valid = await list({
        filters: { endsFrom: new Date("2021-01-01") },
        orderBy: byContribution,
        pagination,
      });

      expect(
        all.filter(({ rate }) => rate.contribution === StatutoryContribution.SOCIAL_SECURITY),
      ).toHaveLength(3);
      expect(
        valid.filter(({ rate }) => rate.contribution === StatutoryContribution.SOCIAL_SECURITY),
      ).toHaveLength(2);
    });

    test("combines the contribution and endsFrom filters", async () => {
      const result = await list({
        filters: {
          contribution: OrganizationContribution.FAMILY_ALLOWANCE,
          endsFrom: new Date("2026-01-01"),
        },
        orderBy: byContribution,
        pagination,
      });

      expect(result).toEqual([]);
    });

    test("returns the admin cost rates of the organization with all their fields", async () => {
      const adminCostOrganizationId = await createOrganization(db, TEST_USER_ID);

      const [adminCostRate] = await db
        .insert(adminCostRates)
        .values({
          organizationId: adminCostOrganizationId,
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          startOn: new Date("2026-01-01"),
          payer: ContributionPayer.EMPLOYER,
          rate: 2.55,
        })
        .returning();
      assertNonNullish(adminCostRate);

      const result = await db.transaction((tx) =>
        listContributionRateSummaries({
          tx,
          organizationId: adminCostOrganizationId,
          filters: undefined,
          orderBy: byContribution,
          pagination,
        }),
      );

      const summary = result.find(({ type }) => type === ContributionRateType.ADMIN_COST);

      if (summary?.type !== ContributionRateType.ADMIN_COST) {
        expect(true).toBeFalse();
        return;
      }

      expect(summary.rate).toEqual({
        id: adminCostRate.id,
        organizationId: adminCostOrganizationId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        startOn: new Date("2026-01-01"),
        endOn: null,
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
        version: 1,
      });
    });

    test("leaves out the admin cost rates of another organization", async () => {
      const otherOrganizationId = await createOrganization(db, TEST_USER_ID);

      await db.insert(adminCostRates).values({
        organizationId: otherOrganizationId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
      });

      const result = await list({ filters: undefined, orderBy: byContribution, pagination });

      expect(result.some(({ type }) => type === ContributionRateType.ADMIN_COST)).toBeFalse();
    });

    test("returns only the statutory rates for an organization without rates", async () => {
      const emptyOrganizationId = await createOrganization(db, TEST_USER_ID);

      const result = await db.transaction((tx) =>
        listContributionRateSummaries({
          tx,
          organizationId: emptyOrganizationId,
          filters: undefined,
          orderBy: byContribution,
          pagination,
        }),
      );

      expect(result.every(({ type }) => type === ContributionRateType.STATUTORY)).toBeTrue();
      expect(result).toHaveLength(4);
    });
  });

  describe("countContributionRateSummaries", () => {
    let countOrganizationId: string;

    beforeAll(async () => {
      countOrganizationId = await createOrganization(db, TEST_USER_ID);

      await db.insert(rates).values({
        organizationId: countOrganizationId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: new Date("2025-01-01"),
        endOn: new Date("2025-12-31"),
        payer: ContributionPayer.EMPLOYER,
        rate: 1.6,
      });

      await db.insert(adminCostRates).values({
        organizationId: countOrganizationId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
      });
    });

    const count = (filters?: Parameters<typeof countContributionRateSummaries>[0]["filters"]) =>
      db.transaction((tx) =>
        countContributionRateSummaries({ tx, organizationId: countOrganizationId, filters }),
      );

    test("counts the rates of the organization, the statutory ones and the admin costs", async () => {
      expect(await count()).toBe(6);
    });

    test("filters the three kinds of rates by contribution", async () => {
      expect(await count({ contribution: StatutoryContribution.SOCIAL_SECURITY })).toBe(3);
      expect(await count({ contribution: OrganizationContribution.FAMILY_ALLOWANCE })).toBe(1);
    });

    test("leaves out the rates ended before endsFrom", async () => {
      expect(await count({ endsFrom: new Date("2026-01-01") })).toBe(3);
    });
  });
});
