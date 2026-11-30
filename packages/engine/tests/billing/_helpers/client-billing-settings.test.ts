import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { findClientBillingSetting } from "../../../src/billing/_helpers/client-billing-settings";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createClient,
  createClientBillingSettings,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("findClientBillingSetting", () => {
  let organizationId: string;
  let otherOrganizationId: string;
  let clientId: string;
  let settingsId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);
    otherOrganizationId = await createOrganization(db, TEST_USER_ID);

    clientId = await createClient(db, organizationId);
    settingsId = await createClientBillingSettings(db, clientId);

    await createClientBillingSettings(db, await createClient(db, organizationId));
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("returns the settings of the client", async () => {
    const setting = await db.transaction((tx) =>
      findClientBillingSetting({ tx, organizationId, clientId }),
    );

    expect(setting?.id).toBe(settingsId);
  });

  test("resolves to undefined for a client without settings", async () => {
    const otherClientId = await createClient(db, organizationId);

    const setting = await db.transaction((tx) =>
      findClientBillingSetting({ tx, organizationId, clientId: otherClientId }),
    );

    expect(setting).toBeUndefined();
  });

  test("resolves to undefined for a client of another organization", async () => {
    const setting = await db.transaction((tx) =>
      findClientBillingSetting({ tx, organizationId: otherOrganizationId, clientId }),
    );

    expect(setting).toBeUndefined();
  });
});
