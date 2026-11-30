import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType } from "@usenullish/nullish-schema/db";
import {
  accountByCode,
  causeMessage,
  createClient,
  createOrganization,
  createProfile,
  createProfileAccount,
  leafAccountId,
  profileAccounts,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_profile_accounts_ledger_account", () => {
  let organizationId: string;
  let profileId: string;
  let incomeAccountId: string;
  let parentAccountId: string;
  let otherAccountId: string;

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
    incomeAccountId = await leafAccountId(db, organizationId, AccountType.INCOME);
    ({ id: parentAccountId } = await accountByCode(db, organizationId, "340"));

    const otherOrganizationId = await createOrganization(db);
    otherAccountId = await leafAccountId(db, otherOrganizationId, AccountType.INCOME);
  });

  test("accepts an account of the organization without child accounts", async () => {
    const { accountId } = await createProfileAccount(db, organizationId, profileId, {
      accountId: incomeAccountId,
    });

    expect(accountId).toBe(incomeAccountId);
  });

  test("rejects an account of another organization", async () => {
    const error = await createProfileAccount(db, organizationId, profileId, {
      accountId: otherAccountId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization");
  });

  test("rejects an account that has child accounts", async () => {
    const error = await createProfileAccount(db, organizationId, profileId, {
      accountId: parentAccountId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("has child accounts");
  });

  test("rejects changing the account to one of another organization", async () => {
    const { id } = await createProfileAccount(db, organizationId, profileId, {
      accountId: incomeAccountId,
    });

    const error = await db
      .update(profileAccounts)
      .set({ accountId: otherAccountId })
      .where(eq(profileAccounts.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization");
  });

  test("rejects changing the account to one that has child accounts", async () => {
    const { id } = await createProfileAccount(db, organizationId, profileId, {
      accountId: incomeAccountId,
    });

    const error = await db
      .update(profileAccounts)
      .set({ accountId: parentAccountId })
      .where(eq(profileAccounts.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("has child accounts");
  });
});
