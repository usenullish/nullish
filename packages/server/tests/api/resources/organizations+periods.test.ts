import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { PeriodStatus } from "@usenullish/nullish-schema/db";
import { PeriodsHandlers } from "../../../src/api/resources/_organizations+periods";
import {
  createPeriod,
  ResourceTest,
  testCreate,
  testGet,
  testList,
  testUpdate,
} from "./_test-utils";

describe("organization periods", () => {
  const context = ResourceTest.init({ resource: PeriodsHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/accounting/periods`;

  const seed = (organizationId: string): Promise<string> =>
    createPeriod({ db: context.db, organizationId });

  const { GetPeriodsResponseSchema: listSchema, GetPeriodResponseSchema: schema } =
    ApiSchema.Periods;

  const item = {
    context,
    schema,
    rootPath: "/accounting/periods",
    resourceKey: "period",
    seed,
  };

  const values = {
    status: PeriodStatus.OPEN,
    startOn: { __date__: "2026-01-01" },
    endOn: { __date__: "2026-12-31" },
  };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "period",
    values: async () => values,
    invalid: { startOn: "2026-01-01" },
  });

  testUpdate({ ...item, values: async () => ({ endOn: { __date__: "2026-11-30" } }) });

  test("refuses a period that overlaps another one", async () => {
    await seed(context.organizationId);

    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: values,
    });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
