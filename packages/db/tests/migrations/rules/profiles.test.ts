import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  clients,
  createClient,
  createOrganization,
  createProfile,
  profiles,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("billing.profiles", () => {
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

  test("accepts a profile with only a name", async () => {
    const { name } = await createProfile(db, organizationId, clientId, { name: "Standard" });

    expect(name).toBe("Standard");
  });

  test("accepts several profiles for a client", async () => {
    await createProfile(db, organizationId, clientId, { name: "Standard" });
    await createProfile(db, organizationId, clientId, { name: "60 days" });

    const rows = await db.select().from(profiles).where(eq(profiles.clientId, clientId));

    expect(rows.map(({ name }) => name).sort()).toEqual(["60 days", "Standard"]);
  });

  test("rejects a blank name", async () => {
    const error = await createProfile(db, organizationId, clientId, { name: "  " }).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("profiles_name_not_blank");
  });

  test("deletes the profiles with their client", async () => {
    await createProfile(db, organizationId, clientId);

    await db.delete(clients).where(eq(clients.id, clientId));

    const rows = await db.select().from(profiles).where(eq(profiles.clientId, clientId));

    expect(rows).toEqual([]);
  });
});
