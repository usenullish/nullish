import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import {
  ContributionPayer,
  DbSchema,
  ExclusionConstraint,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import { OrganizationContributionRatesHandlers } from "../../../src/api/resources/_organizations+payroll+contribution-rates";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

const rates = DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

describe("organization payroll contribution rates", () => {
  const context = ResourceTest.init({ resource: OrganizationContributionRatesHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/payroll/contribution-rates`;

  let codes = 0;
  const nextCode = (): string => `C${++codes}`;

  const seed = async (organizationId: string): Promise<string> => {
    const [row] = await context.db
      .insert(rates)
      .values({
        organizationId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        code: nextCode(),
        payer: ContributionPayer.EMPLOYER,
        rate: 1.6,
        startOn: new Date("2026-01-01"),
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const {
    GetOrganizationContributionRatesResponseSchema: listSchema,
    GetOrganizationContributionRateResponseSchema: schema,
  } = ApiSchema.OrganizationContributionRates;

  const item = {
    context,
    schema,
    rootPath: "/payroll/contribution-rates",
    resourceKey: "rate",
    seed,
  };

  const values = () => ({
    contribution: OrganizationContribution.SICKNESS_INSURANCE,
    code: nextCode(),
    payer: ContributionPayer.EMPLOYEE,
    rate: 0.5,
    annualMaxSalary: { __bigint__: "30000000" },
    startOn: { __date__: "2026-01-01" },
    endOn: null,
  });

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "rate",
    values: async () => values(),
    invalid: { contribution: "unknown" },
  });

  testUpdate({ ...item, values: async () => ({ rate: 1.7 }) });

  testDelete(item);

  test("refuses a rate overlapping another of the same contribution", async () => {
    const body = values();

    const first = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body,
    });

    expect(first.status).toBe(201);

    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: { ...body, startOn: { __date__: "2026-06-01" } },
    });

    expect(response.status).toBe(422);

    const { constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(constraint).toBe(ExclusionConstraint.ORGANIZATION_CONTRIBUTION_RATES_NO_OVERLAP);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
