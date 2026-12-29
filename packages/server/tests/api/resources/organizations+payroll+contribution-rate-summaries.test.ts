import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  ContributionPayer,
  DbSchema,
  OrganizationContribution,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { ContributionRateSummariesHandlers } from "../../../src/api/resources/_organizations+payroll+contribution-rate-summaries";
import { ResourceTest } from "./_test-utils";

const rates = DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const adminCostRates = DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;

const LIST_QUERY = "limit=100&offset=0&sort=contribution&direction=asc";

describe("organization contribution rate summaries", () => {
  const context = ResourceTest.init({ resource: ContributionRateSummariesHandlers });

  const path = ({
    organizationId,
    query = LIST_QUERY,
  }: {
    organizationId: string;
    query?: string;
  }) => `/organizations/${organizationId}/payroll/contribution-rate-summaries?${query}`;

  const seed = async (organizationId: string): Promise<void> => {
    await context.db.insert(rates).values({
      organizationId,
      contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      startOn: new Date("2026-01-01"),
      payer: ContributionPayer.EMPLOYER,
      rate: 1.6,
      annualMaxSalary: 14820000n,
    });
  };

  const { GetContributionRateSummariesResponseSchema: schema } =
    ApiSchema.ContributionRateSummaries;

  test("answers 401 without a session", async () => {
    const response = await context.request({
      path: path({ organizationId: context.organizationId }),
    });

    expect(response.status).toBe(401);
  });

  test("lists the statutory and the organization's rates, decoded", async () => {
    await seed(context.organizationId);

    const response = await context.request({
      path: path({ organizationId: context.organizationId }),
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data.some(({ type }) => type === ContributionRateType.STATUTORY)).toBeTrue();

    const organization = data.find(({ type }) => type === ContributionRateType.ORGANIZATION);

    if (organization?.type !== ContributionRateType.ORGANIZATION) {
      expect(true).toBeFalse();
      return;
    }

    expect(organization.rate.startOn).toEqual(new Date("2026-01-01"));
    expect(organization.rate.endOn).toBeNull();
    expect(organization.rate.annualMaxSalary).toBe(14820000n);
    expect(organization.rate.createdAt).toBeInstanceOf(Date);
  });

  test("returns the total of the rates with count=exact", async () => {
    await seed(context.organizationId);

    const response = await context.request({
      path: path({
        organizationId: context.organizationId,
        query: "limit=1&offset=0&sort=contribution&direction=asc&count=exact",
      }),
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data, pagination } = schema.parse(await response.json());

    expect(data).toHaveLength(1);
    expect(pagination).toEqual({ total: 5 });
  });

  test("lists the admin cost rates of the organization, decoded", async () => {
    await context.db.insert(adminCostRates).values({
      organizationId: context.organizationId,
      contribution: StatutoryContribution.SOCIAL_SECURITY,
      startOn: new Date("2026-01-01"),
      payer: ContributionPayer.EMPLOYER,
      rate: 2.55,
    });

    const response = await context.request({
      path: path({ organizationId: context.organizationId }),
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    const adminCost = data.find(({ type }) => type === ContributionRateType.ADMIN_COST);

    if (adminCost?.type !== ContributionRateType.ADMIN_COST) {
      expect(true).toBeFalse();
      return;
    }

    expect(adminCost.rate.contribution).toBe(StatutoryContribution.SOCIAL_SECURITY);
    expect(adminCost.rate.startOn).toEqual(new Date("2026-01-01"));
    expect(adminCost.rate.endOn).toBeNull();
    expect(adminCost.rate.createdAt).toBeInstanceOf(Date);
  });

  test("decodes the retiree exemption of the statutory rates", async () => {
    const response = await context.request({
      path: path({ organizationId: context.organizationId }),
      user: context.owner,
    });

    const { data } = schema.parse(await response.json());

    const socialSecurity = data.find(
      ({ rate }) => rate.contribution === StatutoryContribution.SOCIAL_SECURITY,
    );

    if (socialSecurity?.type !== ContributionRateType.STATUTORY) {
      expect(true).toBeFalse();
      return;
    }

    expect(socialSecurity.rate.retireeAnnualExemption).toBe(1680000n);
  });

  test("filters by contribution", async () => {
    const response = await context.request({
      path: path({
        organizationId: context.organizationId,
        query: `${LIST_QUERY}&contribution=${StatutoryContribution.SOCIAL_SECURITY}`,
      }),
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data.map(({ rate }) => rate.contribution)).toEqual([
      StatutoryContribution.SOCIAL_SECURITY,
      StatutoryContribution.SOCIAL_SECURITY,
    ]);
  });

  test("filters with endsFrom", async () => {
    const response = await context.request({
      path: path({
        organizationId: context.organizationId,
        query: `${LIST_QUERY}&endsFrom=2026-01-01`,
      }),
      user: context.owner,
    });

    expect(response.status).toBe(200);
  });

  test("lists only the statutory rates to a user outside the organization", async () => {
    await seed(context.organizationId);

    const response = await context.request({
      path: path({ organizationId: context.organizationId }),
      user: context.outsider,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data.every(({ type }) => type === ContributionRateType.STATUTORY)).toBeTrue();
  });

  test("answers 400 for an unknown contribution", async () => {
    const response = await context.request({
      path: path({
        organizationId: context.organizationId,
        query: `${LIST_QUERY}&contribution=unknown`,
      }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid endsFrom", async () => {
    const response = await context.request({
      path: path({ organizationId: context.organizationId, query: `${LIST_QUERY}&endsFrom=nope` }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an unknown sort field", async () => {
    const response = await context.request({
      path: path({
        organizationId: context.organizationId,
        query: "limit=100&offset=0&sort=unknown&direction=asc",
      }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 without the list query", async () => {
    const response = await context.request({
      path: path({ organizationId: context.organizationId, query: "" }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid organization id", async () => {
    const response = await context.request({
      path: path({ organizationId: "not-a-uuid" }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
