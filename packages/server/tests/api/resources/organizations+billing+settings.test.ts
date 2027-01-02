import { describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { DbSchema, UniqueConstraint } from "@usenullish/nullish-schema/db";
import { BillingSettingsHandlers } from "../../../src/api/resources/_organizations+billing+settings";
import { createBankRelation, createOrganization } from "../../../../engine/tests/_test-utils";
import { ResourceTest, testGet, testList, testUpdate } from "./_test-utils";

const billingSettings = DbSchema.Core.Billing.BillingSettingsSchema;

describe("organization billing settings", () => {
  const context = ResourceTest.init({ resource: BillingSettingsHandlers });

  const rootPath = "/billing/settings";
  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/billing/settings`;

  const seed = async (organizationId: string): Promise<string> => {
    const [row] = await context.db
      .select()
      .from(billingSettings)
      .where(eq(billingSettings.organizationId, organizationId));
    assertNonNullish(row);
    return row.id;
  };

  const { GetBillingSettingsResponseSchema: listSchema, GetBillingSettingResponseSchema: schema } =
    ApiSchema.BillingSettings;

  const item = { context, schema, rootPath, resourceKey: "setting", seed };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testUpdate({
    ...item,
    values: async (organizationId) => ({
      paymentTermDays: 10,
      bankRelationId: await createBankRelation(context.db, organizationId),
    }),
  });

  test("answers 422 for a bank relation of another organization", async () => {
    const { db, organizationId, owner } = context;
    const settingId = await seed(organizationId);
    const otherOrganizationId = await createOrganization(db, owner.id);

    const response = await context.request({
      path: `${rootPath}/${settingId}`,
      method: "PATCH",
      user: owner,
      body: { version: 1, bankRelationId: await createBankRelation(db, otherOrganizationId) },
    });

    expect(response.status).toBe(422);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("refuses second settings for the organization", async () => {
    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: { paymentTermDays: 10 },
    });

    expect(response.status).toBe(422);

    const { constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(constraint).toBe(UniqueConstraint.BILLING_SETTINGS_ORG_UIDX);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
