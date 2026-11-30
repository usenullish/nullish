import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType } from "@usenullish/nullish-schema/db";
import {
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

const logsOf = (recordId: string) =>
  db.execute<{
    table_schema: string;
    table_name: string;
    organization_id: string;
    operation: string;
  }>(
    sql`SELECT table_schema, table_name, organization_id, operation FROM audit.logs WHERE record_id = ${recordId} ORDER BY logged_at`,
  );

describe("audit.logs of the billing profiles", () => {
  let organizationId: string;
  let profileId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db);
    const clientId = await createClient(db, organizationId);

    ({ id: profileId } = await createProfile(db, organizationId, clientId));
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("billing.profile_settings", () => {
    let settingsId: string;

    beforeAll(async () => {
      ({ id: settingsId } = await createProfileSettings(db, organizationId, profileId));
    });

    test("records the creation of the settings", async () => {
      const [log] = await logsOf(settingsId);

      expect(log?.table_schema).toBe("billing");
      expect(log?.table_name).toBe("profile_settings");
      expect(log?.organization_id).toBe(organizationId);
      expect(log?.operation).toBe("insert");
    });

    test("records a change of payment term", async () => {
      await db
        .update(profileSettings)
        .set({ paymentTermDays: 60 })
        .where(eq(profileSettings.id, settingsId));

      const logs = await logsOf(settingsId);

      expect(logs.at(-1)?.operation).toBe("update");
    });

    test("records the deletion of the settings", async () => {
      await db.delete(profileSettings).where(eq(profileSettings.id, settingsId));

      const logs = await logsOf(settingsId);

      expect(logs.at(-1)?.operation).toBe("delete");
    });
  });

  describe("billing.profile_accounts", () => {
    let profileAccountId: string;
    let accountId: string;

    beforeAll(async () => {
      accountId = await leafAccountId(db, organizationId, AccountType.INCOME);

      ({ id: profileAccountId } = await createProfileAccount(db, organizationId, profileId, {
        accountId,
      }));
    });

    test("records the creation of an account", async () => {
      const [log] = await logsOf(profileAccountId);

      expect(log?.table_schema).toBe("billing");
      expect(log?.table_name).toBe("profile_accounts");
      expect(log?.organization_id).toBe(organizationId);
      expect(log?.operation).toBe("insert");
    });

    test("records an update of an account", async () => {
      await db
        .update(profileAccounts)
        .set({ accountId })
        .where(eq(profileAccounts.id, profileAccountId));

      const logs = await logsOf(profileAccountId);

      expect(logs.at(-1)?.operation).toBe("update");
    });

    test("records the deletion of an account", async () => {
      await db.delete(profileAccounts).where(eq(profileAccounts.id, profileAccountId));

      const logs = await logsOf(profileAccountId);

      expect(logs.at(-1)?.operation).toBe("delete");
    });
  });

  describe("billing.profiles", () => {
    test("records the creation of a profile", async () => {
      const [log] = await logsOf(profileId);

      expect(log?.table_schema).toBe("billing");
      expect(log?.table_name).toBe("profiles");
      expect(log?.organization_id).toBe(organizationId);
      expect(log?.operation).toBe("insert");
    });

    test("records a change of name", async () => {
      await db.update(profiles).set({ name: "60 days" }).where(eq(profiles.id, profileId));

      const logs = await logsOf(profileId);

      expect(logs.at(-1)?.operation).toBe("update");
    });

    test("records the deletion of a profile", async () => {
      await db.delete(profiles).where(eq(profiles.id, profileId));

      const logs = await logsOf(profileId);

      expect(logs.at(-1)?.operation).toBe("delete");
    });
  });
});
