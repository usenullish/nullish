import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createClient,
  createOrganization,
  createProfile,
  profiles,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("core.assert_and_apply_audit_fields on billing.profiles", () => {
  let profile: typeof profiles.$inferSelect;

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

    profile = await createProfile(db, organizationId, clientId);
  });

  test("increments version and bumps updated_at on an update", async () => {
    const [updated] = await db
      .update(profiles)
      .set({ name: "Maintenance" })
      .where(eq(profiles.id, profile.id))
      .returning();

    expect(updated?.version).toBe(profile.version + 1);
    expect(updated?.updatedAt.getTime()).toBeGreaterThanOrEqual(profile.updatedAt.getTime());
  });

  test("rejects an update that sends back a stale version", async () => {
    await db.update(profiles).set({ name: "Maintenance" }).where(eq(profiles.id, profile.id));

    const error = await db
      .update(profiles)
      .set({ name: "Hosting", version: profile.version })
      .where(eq(profiles.id, profile.id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("was modified concurrently");
  });
});
