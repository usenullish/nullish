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
  profiles,
  profileSettings,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("billing.profile_settings", () => {
  let organizationId: string;
  let profileId: string;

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
  });

  test("accepts settings without any value", async () => {
    const { paymentTermDays, vatRateId, bankRelationId } = await createProfileSettings(
      db,
      organizationId,
      profileId,
    );

    expect({ paymentTermDays, vatRateId, bankRelationId }).toEqual({
      paymentTermDays: null,
      vatRateId: null,
      bankRelationId: null,
    });
  });

  test("accepts a payment term of zero days", async () => {
    const { paymentTermDays } = await createProfileSettings(db, organizationId, profileId, {
      paymentTermDays: 0,
    });

    expect(paymentTermDays).toBe(0);
  });

  test("rejects a negative payment term", async () => {
    const error = await createProfileSettings(db, organizationId, profileId, {
      paymentTermDays: -1,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("profile_settings_payment_term_days_non_negative");
  });

  test("rejects second settings for a profile", async () => {
    await createProfileSettings(db, organizationId, profileId);

    const error = await createProfileSettings(db, organizationId, profileId).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("profile_settings_profile_uidx");
  });

  test("deletes the settings with their profile", async () => {
    await createProfileSettings(db, organizationId, profileId);

    await db.delete(profiles).where(eq(profiles.id, profileId));

    const rows = await db
      .select()
      .from(profileSettings)
      .where(eq(profileSettings.profileId, profileId));

    expect(rows).toEqual([]);
  });
});
