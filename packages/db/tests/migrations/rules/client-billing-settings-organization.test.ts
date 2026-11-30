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

describe("check_client_billing_settings_organization", () => {
  let organizationId: string;
  let clientId: string;
  let otherOrganizationId: string;
  let otherClientId: string;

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

    otherOrganizationId = await createOrganization(db);
    otherClientId = await createClient(db, otherOrganizationId);
  });

  test("accepts settings with the organization of their client", async () => {
    const settings = await createClientBillingSettings(db, organizationId, clientId);

    expect(settings.organizationId).toBe(organizationId);
  });

  test("rejects settings with another organization than their client", async () => {
    const error = await createClientBillingSettings(db, otherOrganizationId, clientId).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.clients");
  });

  test("rejects changing the organization of the settings", async () => {
    const { id } = await createClientBillingSettings(db, organizationId, clientId);

    const error = await db
      .update(clientBillingSettings)
      .set({ organizationId: otherOrganizationId })
      .where(eq(clientBillingSettings.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.clients");
  });

  test("rejects moving the settings to a client of another organization", async () => {
    const { id } = await createClientBillingSettings(db, organizationId, clientId);

    const error = await db
      .update(clientBillingSettings)
      .set({ clientId: otherClientId })
      .where(eq(clientBillingSettings.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.clients");
  });
});
