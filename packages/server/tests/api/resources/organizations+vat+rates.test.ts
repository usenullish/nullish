import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import {
  CheckConstraint,
  DbSchema,
  VatDeclarationBox,
  VatType,
} from "@usenullish/nullish-schema/db";
import { VatRatesHandlers } from "../../../src/api/resources/_organizations+vat+rates";
import { ResourceTest, testCreate, testGet, testList, testUpdate } from "./_test-utils";

const vatRates = DbSchema.Core.Vat.VatRatesSchema;

describe("organization VAT rates", () => {
  const context = ResourceTest.init({ resource: VatRatesHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/accounting/vat/rates`;

  const seed = async (organizationId: string): Promise<string> => {
    const [row] = await context.db
      .insert(vatRates)
      .values({
        organizationId,
        code: "TEST",
        type: VatType.NON_TAXABLE_TURNOVER,
        rate: 0,
        declarationBox: VatDeclarationBox.BOX_220,
        startOn: new Date("2026-01-01"),
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const { GetVatRatesResponseSchema: listSchema, GetVatRateResponseSchema: schema } =
    ApiSchema.VatRates;

  const item = {
    context,
    schema,
    rootPath: "/accounting/vat/rates",
    resourceKey: "rate",
    seed,
  };

  const values = {
    code: "NEW",
    type: VatType.NON_TAXABLE_TURNOVER,
    rate: 0,
    declarationBox: VatDeclarationBox.BOX_221,
    startOn: { __date__: "2026-01-01" },
    endOn: null,
  };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "rate",
    values: async () => values,
    invalid: { type: "unknown" },
  });

  testUpdate({ ...item, values: async () => ({ code: "RENAMED" }) });

  test("refuses a net rate tax without its net rate", async () => {
    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: { ...values, type: VatType.NET_RATE_TAX, rate: 8.1, declarationBox: null },
    });

    expect(response.status).toBe(422);

    const { constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(constraint).toBe(CheckConstraint.NET_RATE_REQUIRED_FOR_NET_RATE_TAX);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("refuses a non-taxable turnover without its declaration box", async () => {
    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: { ...values, declarationBox: null },
    });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
