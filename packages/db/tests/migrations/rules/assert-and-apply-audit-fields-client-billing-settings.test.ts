import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  clientBillingSettings,
  createClient,
  createClientBillingSettings,
  createOrganization,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("core.assert_and_apply_audit_fields on billing.client_billing_settings", () => {
  let settings: typeof clientBillingSettings.$inferSelect;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    const organizationId = await createOrganization(db);
    const clientId = await createClient(db, organizationId);

    settings = await createClientBillingSettings(db, organizationId, clientId);
  });

  test("increments version and bumps updated_at on an update", async () => {
    const [updated] = await db
      .update(clientBillingSettings)
      .set({ paymentTermDays: 60 })
      .where(eq(clientBillingSettings.id, settings.id))
      .returning();

    expect(updated?.version).toBe(settings.version + 1);
    expect(updated?.updatedAt.getTime()).toBeGreaterThanOrEqual(settings.updatedAt.getTime());
  });

  test("rejects an update that sends back a stale version", async () => {
    await db
      .update(clientBillingSettings)
      .set({ paymentTermDays: 60 })
      .where(eq(clientBillingSettings.id, settings.id));

    const error = await db
      .update(clientBillingSettings)
      .set({ paymentTermDays: 90, version: settings.version })
      .where(eq(clientBillingSettings.id, settings.id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("was modified concurrently");
  });
});
