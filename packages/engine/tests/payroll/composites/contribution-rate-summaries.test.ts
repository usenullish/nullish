import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import {
  ContributionPayer,
  DbSchema,
  OrganizationContribution,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { DbCollectionContributionRateSummaries } from "../../../src/payroll/composites/contribution-rate-summaries";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const rates = DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const pagination = { limit: 50, offset: 0 };
const byContribution = { field: "contribution", direction: "asc" as const };

const seedRate = async ({
  organizationId,
  contribution,
  startOn,
  endOn = null,
}: {
  organizationId: string;
  contribution: OrganizationContribution;
  startOn: string;
  endOn?: string | null;
}): Promise<void> => {
  await db.insert(rates).values({
    organizationId,
    contribution,
    startOn: new Date(startOn),
    endOn: endOn === null ? null : new Date(endOn),
    payer: ContributionPayer.EMPLOYER,
    rate: 1.6,
    annualMaxSalary: 14820000n,
  });
};

describe("contribution-rate-summaries", () => {
  let orgId: string;
  let otherOrgId: string;
  let store: DbCollectionContributionRateSummaries;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    store = DbCollectionContributionRateSummaries.create({
      db,
      userId: TEST_USER_ID,
      foreignKeyId: orgId,
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE payroll.organization_contribution_rates CASCADE;`);
  });

  describe("list", () => {
    test("lists the statutory rates when the organization has no contract", async () => {
      const result = await store.list({ pagination, sort: byContribution, filters: undefined });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data.map(({ type, rate }) => [type, rate.contribution])).toEqual([
        [ContributionRateType.STATUTORY, StatutoryContribution.SOCIAL_SECURITY],
        [ContributionRateType.STATUTORY, StatutoryContribution.SOCIAL_SECURITY],
        [ContributionRateType.STATUTORY, StatutoryContribution.UNEMPLOYMENT_INSURANCE],
        [ContributionRateType.STATUTORY, StatutoryContribution.UNEMPLOYMENT_INSURANCE],
      ]);
    });

    test("lists the statutory and the organization's rates together, sorted by contribution", async () => {
      await seedRate({
        organizationId: orgId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        startOn: "2026-01-01",
      });
      await seedRate({
        organizationId: orgId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: "2026-01-01",
      });

      const result = await store.list({ pagination, sort: byContribution, filters: undefined });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data.map(({ rate }) => rate.contribution)).toEqual(
        [
          OrganizationContribution.FAMILY_ALLOWANCE,
          OrganizationContribution.SICKNESS_INSURANCE,
          StatutoryContribution.SOCIAL_SECURITY,
          StatutoryContribution.SOCIAL_SECURITY,
          StatutoryContribution.UNEMPLOYMENT_INSURANCE,
          StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        ].toSorted(),
      );
    });

    test("parses the organization's rates with their audit fields and salaries", async () => {
      await seedRate({
        organizationId: orgId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: "2026-01-01",
      });

      const result = await store.list({ pagination, sort: byContribution, filters: undefined });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const summary = result.result.data.find(
        ({ type }) => type === ContributionRateType.ORGANIZATION,
      );

      if (summary?.type !== ContributionRateType.ORGANIZATION) {
        expect(true).toBeFalse();
        return;
      }

      expect(summary.rate.organizationId).toBe(orgId);
      expect(summary.rate.startOn).toEqual(new Date("2026-01-01"));
      expect(summary.rate.annualMaxSalary).toBe(14820000n);
      expect(summary.rate.annualMinSalary).toBeNull();
      expect(summary.rate.createdAt).toBeInstanceOf(Date);
      expect(summary.rate.version).toBe(1);
    });

    test("parses the statutory rates", async () => {
      const result = await store.list({ pagination, sort: byContribution, filters: undefined });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const [summary] = result.result.data;

      if (summary?.type !== ContributionRateType.STATUTORY) {
        expect(true).toBeFalse();
        return;
      }

      expect(summary.rate.rate).toBe(5.3);
      expect(summary.rate.payer).toBe(ContributionPayer.EMPLOYEE_AND_EMPLOYER);
      expect(summary.rate.startOn).toBeInstanceOf(Date);
    });

    test("paginates across both tables", async () => {
      await seedRate({
        organizationId: orgId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: "2026-01-01",
      });
      await seedRate({
        organizationId: orgId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        startOn: "2026-01-01",
      });

      const first = await store.list({
        pagination: { limit: 3, offset: 0 },
        sort: byContribution,
        filters: undefined,
      });
      const second = await store.list({
        pagination: { limit: 3, offset: 3 },
        sort: byContribution,
        filters: undefined,
      });

      if (first.status === "error" || second.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(first.result.data).toHaveLength(3);
      expect(second.result.data).toHaveLength(3);
      expect(
        new Set([...first.result.data, ...second.result.data].map(({ rate }) => rate.id)).size,
      ).toBe(6);
    });

    test("returns the total of both tables beyond the page", async () => {
      await seedRate({
        organizationId: orgId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: "2026-01-01",
      });
      await seedRate({
        organizationId: otherOrgId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: "2026-01-01",
      });

      const result = await store.list({
        pagination: { limit: 1, offset: 0 },
        sort: byContribution,
        filters: undefined,
        count: { mode: "exact" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data).toHaveLength(1);
      expect(result.result.pagination).toEqual({ total: 5 });
    });

    test("sorts by start date", async () => {
      await seedRate({
        organizationId: orgId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: "2000-01-01",
      });

      const result = await store.list({
        pagination,
        sort: { field: "startOn", direction: "asc" },
        filters: undefined,
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data[0]?.type).toBe(ContributionRateType.ORGANIZATION);
    });

    test("filters by contribution", async () => {
      await seedRate({
        organizationId: orgId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: "2026-01-01",
      });

      const statutory = await store.list({
        pagination,
        sort: byContribution,
        filters: { contribution: StatutoryContribution.SOCIAL_SECURITY },
      });
      const organization = await store.list({
        pagination,
        sort: byContribution,
        filters: { contribution: OrganizationContribution.FAMILY_ALLOWANCE },
      });

      if (statutory.status === "error" || organization.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(statutory.result.data.map(({ rate }) => rate.contribution)).toEqual([
        StatutoryContribution.SOCIAL_SECURITY,
        StatutoryContribution.SOCIAL_SECURITY,
      ]);
      expect(organization.result.data.map(({ rate }) => rate.contribution)).toEqual([
        OrganizationContribution.FAMILY_ALLOWANCE,
      ]);
    });

    test("filters out the rates ended before endsFrom, keeping the ongoing and the ending ones", async () => {
      await seedRate({
        organizationId: orgId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: "2025-01-01",
        endOn: "2025-12-31",
      });
      await seedRate({
        organizationId: orgId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        startOn: "2025-01-01",
        endOn: "2026-01-01",
      });
      await seedRate({
        organizationId: orgId,
        contribution: OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
        startOn: "2027-01-01",
      });

      const result = await store.list({
        pagination,
        sort: byContribution,
        filters: { endsFrom: new Date("2026-01-01") },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const contributions = result.result.data
        .filter(({ type }) => type === ContributionRateType.ORGANIZATION)
        .map(({ rate }) => rate.contribution);

      expect(contributions).toEqual([
        OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
        OrganizationContribution.SICKNESS_INSURANCE,
      ]);
    });

    test("leaves out the rates of another organization", async () => {
      await seedRate({
        organizationId: otherOrgId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: "2026-01-01",
      });

      const result = await store.list({ pagination, sort: byContribution, filters: undefined });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(
        result.result.data.every(({ type }) => type === ContributionRateType.STATUTORY),
      ).toBeTrue();
    });

    test("lists only the statutory rates for an organization the user is not a member of", async () => {
      await seedRate({
        organizationId: otherOrgId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: "2026-01-01",
      });

      const result = await DbCollectionContributionRateSummaries.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: otherOrgId,
      }).list({ pagination, sort: byContribution, filters: undefined });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(
        result.result.data.every(({ type }) => type === ContributionRateType.STATUTORY),
      ).toBeTrue();
    });

    test("rejects sorting by an unknown field", async () => {
      const result = await store.list({
        pagination,
        sort: { field: "unknown", direction: "asc" },
        filters: undefined,
      });

      expect(result.status).toBe("error");
    });
  });
});
