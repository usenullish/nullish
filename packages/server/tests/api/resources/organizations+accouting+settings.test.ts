import { describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { AccountingSettingsHandlers } from "../../../src/api/resources/_organizations+accouting+settings";
import { ResourceTest, testGet, testList, testUpdate } from "./_test-utils";

const accountingSettings = DbSchema.Core.Accounting.AccountingSettingsSchema;

describe("organization accounting settings", () => {
  const context = ResourceTest.init({ resource: AccountingSettingsHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/accounting/settings`;

  const seed = async (organizationId: string): Promise<string> => {
    const [row] = await context.db
      .select()
      .from(accountingSettings)
      .where(eq(accountingSettings.organizationId, organizationId));
    assertNonNullish(row);
    return row.id;
  };

  const {
    GetAccountingSettingsResponseSchema: listSchema,
    GetAccountingSettingResponseSchema: schema,
  } = ApiSchema.AccountingSettings;

  const item = {
    context,
    schema,
    rootPath: "/accounting/settings",
    resourceKey: "setting",
    seed,
  };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testUpdate({ ...item, values: async () => ({ baseCurrency: "EUR" }) });

  test("refuses second settings for the organization", async () => {
    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: { baseCurrency: "CHF" },
    });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
