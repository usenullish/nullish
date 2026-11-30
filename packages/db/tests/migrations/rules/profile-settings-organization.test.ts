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
  createProfileSettings,
  profileSettings,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_profile_settings_organization", () => {
  let organizationId: string;
  let profileId: string;
  let otherOrganizationId: string;
  let otherProfileId: string;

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
    const clientId = await createClient(db, organizationId);
    ({ id: profileId } = await createProfile(db, organizationId, clientId));

    otherOrganizationId = await createOrganization(db);
    const otherClientId = await createClient(db, otherOrganizationId);
    ({ id: otherProfileId } = await createProfile(db, otherOrganizationId, otherClientId));
  });

  test("accepts settings with the organization of their profile", async () => {
    const settings = await createProfileSettings(db, organizationId, profileId);

    expect(settings.organizationId).toBe(organizationId);
  });

  test("rejects settings with another organization than their profile", async () => {
    const error = await createProfileSettings(db, otherOrganizationId, profileId).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.profiles");
  });

  test("rejects changing the organization of the settings", async () => {
    const { id } = await createProfileSettings(db, organizationId, profileId);

    const error = await db
      .update(profileSettings)
      .set({ organizationId: otherOrganizationId })
      .where(eq(profileSettings.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.profiles");
  });

  test("rejects moving the settings to a profile of another organization", async () => {
    const { id } = await createProfileSettings(db, organizationId, profileId);

    const error = await db
      .update(profileSettings)
      .set({ profileId: otherProfileId })
      .where(eq(profileSettings.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.profiles");
  });
});
