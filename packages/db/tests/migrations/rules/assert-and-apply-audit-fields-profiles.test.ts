import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createClient,
  createOrganization,
  createProfile,
  createProfileAccount,
  createProfileSettings,
  leafAccountId,
  profileAccounts,
  profiles,
  profileSettings,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("core.assert_and_apply_audit_fields on the billing profiles", () => {
  let organizationId: string;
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
    organizationId = await createOrganization(db);
    const clientId = await createClient(db, organizationId);

    profile = await createProfile(db, organizationId, clientId);
  });

  describe("billing.profiles", () => {
    test("increments version and bumps updated_at on an update", async () => {
      const [updated] = await db
        .update(profiles)
        .set({ name: "60 days" })
        .where(eq(profiles.id, profile.id))
        .returning();

      expect(updated?.version).toBe(profile.version + 1);
      expect(updated?.updatedAt.getTime()).toBeGreaterThanOrEqual(profile.updatedAt.getTime());
    });

    test("rejects an update that sends back a stale version", async () => {
      await db.update(profiles).set({ name: "60 days" }).where(eq(profiles.id, profile.id));

      const error = await db
        .update(profiles)
        .set({ name: "90 days", version: profile.version })
        .where(eq(profiles.id, profile.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("was modified concurrently");
    });
  });

  describe("billing.profile_settings", () => {
    let settings: typeof profileSettings.$inferSelect;

    beforeEach(async () => {
      settings = await createProfileSettings(db, organizationId, profile.id);
    });

    test("increments version and bumps updated_at on an update", async () => {
      const [updated] = await db
        .update(profileSettings)
        .set({ paymentTermDays: 60 })
        .where(eq(profileSettings.id, settings.id))
        .returning();

      expect(updated?.version).toBe(settings.version + 1);
      expect(updated?.updatedAt.getTime()).toBeGreaterThanOrEqual(settings.updatedAt.getTime());
    });

    test("rejects an update that sends back a stale version", async () => {
      await db
        .update(profileSettings)
        .set({ paymentTermDays: 60 })
        .where(eq(profileSettings.id, settings.id));

      const error = await db
        .update(profileSettings)
        .set({ paymentTermDays: 90, version: settings.version })
        .where(eq(profileSettings.id, settings.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("was modified concurrently");
    });
  });

  describe("billing.profile_accounts", () => {
    let accountId: string;
    let profileAccount: typeof profileAccounts.$inferSelect;

    beforeEach(async () => {
      accountId = await leafAccountId(db, organizationId, AccountType.INCOME);

      profileAccount = await createProfileAccount(db, organizationId, profile.id, { accountId });
    });

    test("increments version and bumps updated_at on an update", async () => {
      const [updated] = await db
        .update(profileAccounts)
        .set({ accountId })
        .where(eq(profileAccounts.id, profileAccount.id))
        .returning();

      expect(updated?.version).toBe(profileAccount.version + 1);
      expect(updated?.updatedAt.getTime()).toBeGreaterThanOrEqual(
        profileAccount.updatedAt.getTime(),
      );
    });

    test("rejects an update that sends back a stale version", async () => {
      await db
        .update(profileAccounts)
        .set({ accountId })
        .where(eq(profileAccounts.id, profileAccount.id));

      const error = await db
        .update(profileAccounts)
        .set({ accountId, version: profileAccount.version })
        .where(eq(profileAccounts.id, profileAccount.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("was modified concurrently");
    });
  });
});
