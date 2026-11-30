import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import { DbCollectionClientSummaries } from "../../../src/billing/composites/client-summaries";
import {
  createClientBillingSettings,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const clients = DbSchema.Billing.Clients.ClientsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("DbCollectionClientSummaries", () => {
  let organizationId: string;
  let settingsId: string;

  const insertClient = async (name: string): Promise<string> => {
    const [row] = await db.insert(clients).values({ organizationId, name }).returning();
    assertNonNullish(row);
    return row.id;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);

    const withSettingsId = await insertClient("Beta");
    await insertClient("Alpha");
    await insertClient("Gamma");

    settingsId = await createClientBillingSettings(db, withSettingsId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = ({
    userId = TEST_USER_ID,
    field = "name",
    direction = "asc",
    limit = 10,
    offset = 0,
  }: {
    userId?: string;
    field?: string;
    direction?: "asc" | "desc";
    limit?: number;
    offset?: number;
  } = {}) =>
    DbCollectionClientSummaries.create({ db, userId, foreignKeyId: organizationId }).list({
      pagination: { limit, offset },
      sort: { field, direction },
    });

  test("lists the clients with their billing settings, null when they have none", async () => {
    const result = await list();

    if (result.status === "error") {
      throw result.err;
    }

    expect(
      result.result.data.map(({ client: { name }, billingSettings }) => ({
        name,
        settingsId: billingSettings?.id ?? null,
      })),
    ).toEqual([
      { name: "Alpha", settingsId: null },
      { name: "Beta", settingsId },
      { name: "Gamma", settingsId: null },
    ]);
  });

  test("sorts by a field of the client", async () => {
    const result = await list({ direction: "desc" });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data.map(({ client: { name } }) => name)).toEqual([
      "Gamma",
      "Beta",
      "Alpha",
    ]);
  });

  test("paginates", async () => {
    const result = await list({ limit: 1, offset: 1 });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data.map(({ client: { name } }) => name)).toEqual(["Beta"]);
  });

  test("returns an error Result for a field that is not a column of the client", async () => {
    const result = await list({ field: "paymentTermDays" });

    expect(result.status).toBe("error");
  });

  test("lists nothing to a user outside the organization", async () => {
    const result = await list({ userId: TEST_OTHER_USER_ID });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.data).toEqual([]);
  });
});
