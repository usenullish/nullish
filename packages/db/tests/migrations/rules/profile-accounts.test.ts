import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType, SystemAccountPurpose } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createClient,
  createOrganization,
  createProfile,
  createProfileAccount,
  leafAccountId,
  profileAccounts,
  profiles,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("billing.profile_accounts", () => {
  let organizationId: string;
  let profileId: string;
  let accountId: string;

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
    accountId = await leafAccountId(db, organizationId, AccountType.INCOME);
  });

  test("accepts an account for the default income", async () => {
    const { purpose } = await createProfileAccount(db, organizationId, profileId, {
      accountId,
      purpose: SystemAccountPurpose.DEFAULT_INCOME,
    });

    expect(purpose).toBe(SystemAccountPurpose.DEFAULT_INCOME);
  });

  test.each(
    Object.values(SystemAccountPurpose).filter(
      (purpose) => purpose !== SystemAccountPurpose.DEFAULT_INCOME,
    ),
  )("rejects an account for the purpose %s", async (purpose) => {
    const error = await createProfileAccount(db, organizationId, profileId, {
      accountId,
      purpose,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("profile_accounts_purpose_default_income");
  });

  test("rejects a second account with the same purpose for a profile", async () => {
    await createProfileAccount(db, organizationId, profileId, { accountId });

    const error = await createProfileAccount(db, organizationId, profileId, {
      accountId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("profile_accounts_profile_purpose_uidx");
  });

  test("deletes the accounts with their profile", async () => {
    await createProfileAccount(db, organizationId, profileId, { accountId });

    await db.delete(profiles).where(eq(profiles.id, profileId));

    const rows = await db
      .select()
      .from(profileAccounts)
      .where(eq(profileAccounts.profileId, profileId));

    expect(rows).toEqual([]);
  });
});
