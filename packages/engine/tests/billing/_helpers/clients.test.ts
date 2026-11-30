import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { getClient } from "../../../src/billing/_helpers/clients";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createClient,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("billing/_helpers/clients", () => {
  let orgId: string;
  let clientId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    clientId = await createClient(db, orgId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("getClient", () => {
    test("returns the client matching the id", async () => {
      const { id, organizationId } = await db.transaction((tx) => getClient({ tx, id: clientId }));

      expect(id).toBe(clientId);
      expect(organizationId).toBe(orgId);
    });

    test("rejects when the id matches nothing", async () => {
      await expect(
        db.transaction((tx) => getClient({ tx, id: TEST_MISSING_ID })),
      ).rejects.toThrow();
    });
  });
});
