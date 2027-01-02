import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import {
  ContributionPayer,
  DbSchema,
  ExclusionConstraint,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import { StatutoryAdminCostRatesHandlers } from "../../../src/api/resources/_organizations+payroll+admin-cost-rates";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

const rates = DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;

describe("organization payroll admin cost rates", () => {
  const context = ResourceTest.init({ resource: StatutoryAdminCostRatesHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/payroll/admin-cost-rates`;

  let years = 0;
  const nextYear = (): number => 2000 + ++years;

  const seed = async (organizationId: string): Promise<string> => {
    const year = nextYear();

    const [row] = await context.db
      .insert(rates)
      .values({
        organizationId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
        startOn: new Date(`${year}-01-01`),
        endOn: new Date(`${year}-12-31`),
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const {
    GetStatutoryAdminCostRatesResponseSchema: listSchema,
    GetStatutoryAdminCostRateResponseSchema: schema,
  } = ApiSchema.StatutoryAdminCostRates;

  const item = {
    context,
    schema,
    rootPath: "/payroll/admin-cost-rates",
    resourceKey: "rate",
    seed,
  };

  const values = () => {
    const year = nextYear();

    return {
      contribution: StatutoryContribution.SOCIAL_SECURITY,
      payer: ContributionPayer.EMPLOYER,
      rate: 2.55,
      startOn: { __date__: `${year}-01-01` },
      endOn: { __date__: `${year}-12-31` },
    };
  };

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

  testUpdate({ ...item, values: async () => ({ rate: 2.6 }) });

  testDelete(item);

  test("refuses a rate paid by the employee", async () => {
    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: { ...values(), payer: ContributionPayer.EMPLOYEE },
    });

    expect(response.status).toBe(400);
  });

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
      body: { ...body, rate: 2.6 },
    });

    expect(response.status).toBe(422);

    const { constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(constraint).toBe(ExclusionConstraint.STATUTORY_ADMIN_COST_RATES_NO_OVERLAP);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
