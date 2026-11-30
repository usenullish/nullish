import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { asc, desc, eq } from "drizzle-orm";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { assertNonNullish } from "@usenullish/nullish-common";
import { listClientSummaries } from "../../../src/billing/_helpers/client-summaries";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createClientBillingSettings,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("billing/_helpers/client-summaries", () => {
  const clients = DbSchema.Billing.Clients.ClientsSchema;
  const clientBillingSettings = DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema;

  const insertClient = async ({
    organizationId,
    name,
  }: {
    organizationId: string;
    name: string;
  }): Promise<string> => {
    const [row] = await db.insert(clients).values({ organizationId, name }).returning();
    assertNonNullish(row);
    return row.id;
  };

  const names = (summaries: Awaited<ReturnType<typeof listClientSummaries>>): string[] =>
    summaries.map(({ client: { name } }) => name);

  let organizationId: string;
  let settingsId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);

    const withSettingsId = await insertClient({ organizationId, name: "Beta" });
    await insertClient({ organizationId, name: "Alpha" });
    await insertClient({ organizationId, name: "Gamma" });

    settingsId = await createClientBillingSettings(db, withSettingsId);

    await db
      .update(clientBillingSettings)
      .set({ paymentTermDays: 10 })
      .where(eq(clientBillingSettings.id, settingsId));

    const otherOrganizationId = await createOrganization(db, TEST_USER_ID);
    const otherClientId = await insertClient({
      organizationId: otherOrganizationId,
      name: "Other",
    });
    await createClientBillingSettings(db, otherClientId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("listClientSummaries", () => {
    test("returns each client of the organization once", async () => {
      const result = await db.transaction((tx) =>
        listClientSummaries({
          tx,
          organizationId,
          orderBy: [asc(clients.name)],
          pagination: { limit: 100, offset: 0 },
        }),
      );

      expect(names(result)).toEqual(["Alpha", "Beta", "Gamma"]);
    });

    test("returns the billing settings of a client", async () => {
      const result = await db.transaction((tx) =>
        listClientSummaries({
          tx,
          organizationId,
          orderBy: [asc(clients.name)],
          pagination: { limit: 1, offset: 1 },
        }),
      );

      const [summary] = result;

      expect(summary?.billingSettings?.id).toBe(settingsId);
      expect(summary?.billingSettings?.paymentTermDays).toBe(10);
    });

    test("returns null for a client without billing settings", async () => {
      const result = await db.transaction((tx) =>
        listClientSummaries({
          tx,
          organizationId,
          orderBy: [asc(clients.name)],
          pagination: { limit: 1, offset: 0 },
        }),
      );

      expect(names(result)).toEqual(["Alpha"]);
      expect(result[0]?.billingSettings).toBeNull();
    });

    test("orders by the given column of the client", async () => {
      const result = await db.transaction((tx) =>
        listClientSummaries({
          tx,
          organizationId,
          orderBy: [desc(clients.name)],
          pagination: { limit: 100, offset: 0 },
        }),
      );

      expect(names(result)).toEqual(["Gamma", "Beta", "Alpha"]);
    });

    test("applies the limit and the offset", async () => {
      const result = await db.transaction((tx) =>
        listClientSummaries({
          tx,
          organizationId,
          orderBy: [asc(clients.name)],
          pagination: { limit: 1, offset: 1 },
        }),
      );

      expect(names(result)).toEqual(["Beta"]);
    });
  });
});
