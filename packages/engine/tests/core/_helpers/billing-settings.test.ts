import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { getBillingSetting } from "../../../src/core/_helpers/billing-settings";
import { envDbUrl } from "@usenullish/nullish-env";
import { createOrganization, resetDb, seedUsers, TEST_USER_ID } from "../../_test-utils";

const billingSettings = DbSchema.Core.Billing.BillingSettingsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("getBillingSetting", () => {
  let orgId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    await createOrganization(db, TEST_USER_ID);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("returns the organization's single seeded settings row", async () => {
    const [row] = await db
      .select()
      .from(billingSettings)
      .where(eq(billingSettings.organizationId, orgId));

    const setting = await db.transaction((tx) => getBillingSetting({ tx, organizationId: orgId }));

    expect(setting.id).toBe(row?.id ?? "");
    expect(setting.paymentTermDays).toBe(30);
  });

  test("rejects when the organization has no settings row", async () => {
    await db.delete(billingSettings).where(eq(billingSettings.organizationId, orgId));

    await expect(
      db.transaction((tx) => getBillingSetting({ tx, organizationId: orgId })),
    ).rejects.toThrow();
  });
});
