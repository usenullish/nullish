import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { DbSchema, UniqueConstraint } from "@usenullish/nullish-schema/db";
import { VatSettingsHandlers } from "../../../src/api/resources/_organizations+vat+settings";
import { ResourceTest, testCreate, testGet, testList, testUpdate } from "./_test-utils";

const vatSettings = DbSchema.Core.Vat.VatSettingsSchema;

describe("organization VAT settings", () => {
  const context = ResourceTest.init({ resource: VatSettingsHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/accounting/vat/settings`;

  const seed = async (organizationId: string): Promise<string> => {
    const [row] = await context.db
      .insert(vatSettings)
      .values({ organizationId, vatNumber: "CHE-123.456.789 MWST" })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const { GetVatSettingsResponseSchema: listSchema, GetVatSettingResponseSchema: schema } =
    ApiSchema.VatSettings;

  const item = {
    context,
    schema,
    rootPath: "/accounting/vat/settings",
    resourceKey: "setting",
    seed,
  };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "setting",
    values: async () => ({ vatNumber: "CHE-123.456.789 MWST" }),
    invalid: { vatNumber: "CHE-123" },
  });

  testUpdate({ ...item, values: async () => ({ vatNumber: "CHE-987.654.321 TVA" }) });

  test("refuses second settings for the organization", async () => {
    await seed(context.organizationId);

    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: { vatNumber: "CHE-123.456.789 MWST" },
    });

    expect(response.status).toBe(422);

    const { constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(constraint).toBe(UniqueConstraint.VAT_SETTINGS_ORG_UIDX);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
