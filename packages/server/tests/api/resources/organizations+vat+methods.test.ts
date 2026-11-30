import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DbSchema, VatPaymentMethod, VatRemunerationMethod } from "@usenullish/nullish-schema/db";
import { VatMethodsHandlers } from "../../../src/api/resources/_organizations+vat+methods";
import {
  createPeriod,
  ResourceTest,
  testCreate,
  testGet,
  testList,
  testUpdate,
} from "./_test-utils";

const vatSettings = DbSchema.Core.Vat.VatSettingsSchema;
const vatMethods = DbSchema.Core.Vat.VatMethodsSchema;

describe("organization VAT methods", () => {
  const context = ResourceTest.init({ resource: VatMethodsHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/accounting/vat/methods`;

  const createVatSettings = (organizationId: string) =>
    context.db.insert(vatSettings).values({ organizationId, vatNumber: "CHE-123.456.789 MWST" });

  const methods = {
    remunerationMethod: VatRemunerationMethod.AGREED,
    paymentMethod: VatPaymentMethod.NET_RATE,
  };

  const seed = async (organizationId: string): Promise<string> => {
    await createVatSettings(organizationId);

    const periodId = await createPeriod({ db: context.db, organizationId });

    const [row] = await context.db
      .insert(vatMethods)
      .values({ organizationId, periodId, ...methods })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const { GetVatMethodsResponseSchema: listSchema, GetVatMethodResponseSchema: schema } =
    ApiSchema.VatMethods;

  const item = {
    context,
    schema,
    rootPath: "/accounting/vat/methods",
    resourceKey: "method",
    seed,
  };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "method",
    values: async (organizationId) => {
      await createVatSettings(organizationId);

      return { periodId: await createPeriod({ db: context.db, organizationId }), ...methods };
    },
    invalid: { paymentMethod: "unknown" },
  });

  testUpdate({
    ...item,
    values: async () => ({ remunerationMethod: VatRemunerationMethod.RECEIVED }),
  });

  test("refuses methods without the VAT settings of the organization", async () => {
    const { db, organizationId } = context;

    const response = await context.request({
      path: childPath(organizationId),
      method: "POST",
      user: context.owner,
      body: { periodId: await createPeriod({ db, organizationId }), ...methods },
    });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
