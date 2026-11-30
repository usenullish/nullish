import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  clientBillingSettings,
  createClient,
  createClientBillingSettings,
  createOrganization,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const logsOf = (recordId: string) =>
  db.execute<{
    table_schema: string;
    table_name: string;
    organization_id: string;
    operation: string;
  }>(
    sql`SELECT table_schema, table_name, organization_id, operation FROM audit.logs WHERE record_id = ${recordId} ORDER BY logged_at`,
  );

describe("audit.logs of billing.client_billing_settings", () => {
  let organizationId: string;
  let settingsId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db);
    const clientId = await createClient(db, organizationId);

    ({ id: settingsId } = await createClientBillingSettings(db, organizationId, clientId));
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("records the creation of the settings", async () => {
    const [log] = await logsOf(settingsId);

    expect(log?.table_schema).toBe("billing");
    expect(log?.table_name).toBe("client_billing_settings");
    expect(log?.organization_id).toBe(organizationId);
    expect(log?.operation).toBe("insert");
  });

  test("records a change of payment term", async () => {
    await db
      .update(clientBillingSettings)
      .set({ paymentTermDays: 60 })
      .where(eq(clientBillingSettings.id, settingsId));

    const logs = await logsOf(settingsId);

    expect(logs.at(-1)?.operation).toBe("update");
  });

  test("records the deletion of the settings", async () => {
    await db.delete(clientBillingSettings).where(eq(clientBillingSettings.id, settingsId));

    const logs = await logsOf(settingsId);

    expect(logs.at(-1)?.operation).toBe("delete");
  });
});
