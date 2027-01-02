import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { DbSchema, UniqueConstraint } from "@usenullish/nullish-schema/db";
import { VatPeriodsHandlers } from "../../../src/api/resources/_organizations+vat+periods";
import {
  createPeriod,
  ResourceTest,
  testCreate,
  testGet,
  testList,
  testUpdate,
} from "./_test-utils";

const vatPeriods = DbSchema.Core.Vat.VatPeriodsSchema;

describe("organization VAT periods", () => {
  const context = ResourceTest.init({ resource: VatPeriodsHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/accounting/vat/periods`;

  const seed = async (organizationId: string): Promise<string> => {
    await createPeriod({ db: context.db, organizationId });

    const [row] = await context.db
      .insert(vatPeriods)
      .values({
        organizationId,
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-06-30"),
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const { GetVatPeriodsResponseSchema: listSchema, GetVatPeriodResponseSchema: schema } =
    ApiSchema.VatPeriods;

  const item = {
    context,
    schema,
    rootPath: "/accounting/vat/periods",
    resourceKey: "period",
    seed,
  };

  const values = {
    startOn: { __date__: "2026-01-01" },
    endOn: { __date__: "2026-06-30" },
  };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "period",
    values: async (organizationId) => {
      await createPeriod({ db: context.db, organizationId });

      return values;
    },
    invalid: { startOn: "2026-01-01" },
  });

  testUpdate({ ...item, values: async () => ({ endOn: { __date__: "2026-03-31" } }) });

  test("refuses a VAT period that starts on the same date as another one", async () => {
    await seed(context.organizationId);

    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: values,
    });

    expect(response.status).toBe(422);

    const { constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(constraint).toBe(UniqueConstraint.VAT_PERIODS_ORG_START_UIDX);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("refuses a VAT period without a period covering it", async () => {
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
