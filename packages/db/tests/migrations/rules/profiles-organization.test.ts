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

describe("check_profiles_organization", () => {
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

  test("accepts a profile with the organization of its client", async () => {
    const profile = await createProfile(db, organizationId, clientId);

    expect(profile.organizationId).toBe(organizationId);
  });

  test("rejects a profile with another organization than its client", async () => {
    const error = await createProfile(db, otherOrganizationId, clientId).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.clients");
  });

  test("rejects changing the organization of a profile", async () => {
    const { id } = await createProfile(db, organizationId, clientId);

    const error = await db
      .update(profiles)
      .set({ organizationId: otherOrganizationId })
      .where(eq(profiles.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.clients");
  });

  test("rejects moving a profile to a client of another organization", async () => {
    const { id } = await createProfile(db, organizationId, clientId);

    const error = await db
      .update(profiles)
      .set({ clientId: otherClientId })
      .where(eq(profiles.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.clients");
  });
});
