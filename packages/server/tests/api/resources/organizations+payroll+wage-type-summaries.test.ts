import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { SystemWageTypePurpose, WageTypeContribution } from "@usenullish/nullish-schema/db";
import { WageTypeSummariesHandlers } from "../../../src/api/resources/_organizations+payroll+wage-type-summaries";
import { ResourceTest } from "./_test-utils";

const LIST_QUERY = "limit=100&offset=0&sort=code&direction=asc";

describe("organization wage type summaries", () => {
  const context = ResourceTest.init({ resource: WageTypeSummariesHandlers });

  const path = ({
    organizationId,
    query = LIST_QUERY,
  }: {
    organizationId: string;
    query?: string;
  }) => `/organizations/${organizationId}/payroll/wage-type-summaries?${query}`;

  const { GetWageTypeSummariesResponseSchema: schema } = ApiSchema.WageTypeSummaries;

  test("answers 401 without a session", async () => {
    const response = await context.request({
      path: path({ organizationId: context.organizationId }),
    });

    expect(response.status).toBe(401);
  });

  test("lists the wage types of the organization, decoded", async () => {
    const response = await context.request({
      path: path({ organizationId: context.organizationId }),
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    const salary = data.find(({ wageType: { code } }) => code === "1000");
    const socialSecurity = data.find(({ wageType: { code } }) => code === "5010");

    expect(salary?.wageType.createdAt).toBeInstanceOf(Date);
    expect(salary?.contributions).toContain(WageTypeContribution.SOCIAL_SECURITY);
    expect(salary?.systemPurpose).toBeNull();
    expect(socialSecurity?.systemPurpose).toBe(SystemWageTypePurpose.SOCIAL_SECURITY_CONTRIBUTION);
  });

  test("lists nothing to a user outside the organization", async () => {
    const response = await context.request({
      path: path({ organizationId: context.organizationId }),
      user: context.outsider,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data).toEqual([]);
  });

  test("filters by kind and search", async () => {
    const response = await context.request({
      path: path({
        organizationId: context.organizationId,
        query: `${LIST_QUERY}&kind=deduction&search=501`,
      }),
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data.map(({ wageType: { code } }) => code)).toEqual(["5010", "5012"]);
  });

  test("returns the total of the wage types with count=exact", async () => {
    const response = await context.request({
      path: path({
        organizationId: context.organizationId,
        query: "limit=1&offset=0&sort=code&direction=asc&kind=deduction&search=501&count=exact",
      }),
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data, pagination } = schema.parse(await response.json());

    expect(data).toHaveLength(1);
    expect(pagination).toEqual({ total: 2 });
  });

  test("answers 400 for an unknown kind", async () => {
    const response = await context.request({
      path: path({
        organizationId: context.organizationId,
        query: `${LIST_QUERY}&kind=unknown`,
      }),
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
