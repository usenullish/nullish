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
  createVatRate,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_client_billing_settings_vat_rate", () => {
  let organizationId: string;
  let clientId: string;
  let vatRateId: string;
  let otherVatRateId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    clientId = await createClient(db, organizationId);
    vatRateId = await createVatRate(db, organizationId);

    const otherOrganizationId = await createOrganization(db);
    otherVatRateId = await createVatRate(db, otherOrganizationId);
  });

  test("accepts a VAT rate of the organization", async () => {
    const settings = await createClientBillingSettings(db, organizationId, clientId, { vatRateId });

    expect(settings.vatRateId).toBe(vatRateId);
  });

  test("rejects a VAT rate of another organization", async () => {
    const error = await createClientBillingSettings(db, organizationId, clientId, {
      vatRateId: otherVatRateId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization");
  });

  test("rejects changing the VAT rate to one of another organization", async () => {
    const { id } = await createClientBillingSettings(db, organizationId, clientId, { vatRateId });

    const error = await db
      .update(clientBillingSettings)
      .set({ vatRateId: otherVatRateId })
      .where(eq(clientBillingSettings.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization");
  });

  test("allows clearing the VAT rate", async () => {
    const { id } = await createClientBillingSettings(db, organizationId, clientId, { vatRateId });

    const [updated] = await db
      .update(clientBillingSettings)
      .set({ vatRateId: null })
      .where(eq(clientBillingSettings.id, id))
      .returning();

    expect(updated?.vatRateId).toBeNull();
  });
});
