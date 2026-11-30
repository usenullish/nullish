import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  clientBillingSettings,
  clients,
  createClient,
  createClientBillingSettings,
  createOrganization,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("billing.client_billing_settings", () => {
  let organizationId: string;
  let clientId: string;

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
  });

  test("accepts settings without any value", async () => {
    const { paymentTermDays, vatRateId, bankRelationId, incomeAccountId } =
      await createClientBillingSettings(db, organizationId, clientId);

    expect({ paymentTermDays, vatRateId, bankRelationId, incomeAccountId }).toEqual({
      paymentTermDays: null,
      vatRateId: null,
      bankRelationId: null,
      incomeAccountId: null,
    });
  });

  test("accepts a payment term of zero days", async () => {
    const { paymentTermDays } = await createClientBillingSettings(db, organizationId, clientId, {
      paymentTermDays: 0,
    });

    expect(paymentTermDays).toBe(0);
  });

  test("rejects a negative payment term", async () => {
    const error = await createClientBillingSettings(db, organizationId, clientId, {
      paymentTermDays: -1,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("client_billing_settings_payment_term_days_non_negative");
  });

  test("rejects second settings for a client", async () => {
    await createClientBillingSettings(db, organizationId, clientId);

    const error = await createClientBillingSettings(db, organizationId, clientId).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("client_billing_settings_client_uidx");
  });

  test("deletes the settings with their client", async () => {
    await createClientBillingSettings(db, organizationId, clientId);

    await db.delete(clients).where(eq(clients.id, clientId));

    const rows = await db
      .select()
      .from(clientBillingSettings)
      .where(eq(clientBillingSettings.clientId, clientId));

    expect(rows).toEqual([]);
  });
});
