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
  leafAccountId,
  profileAccounts,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_profile_accounts_default_income", () => {
  let organizationId: string;
  let profileId: string;
  let incomeAccountId: string;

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
  });

  test("accepts an income account", async () => {
    const { accountId } = await createProfileAccount(db, organizationId, profileId, {
      accountId: incomeAccountId,
    });

    expect(accountId).toBe(incomeAccountId);
  });

  test("rejects an account that is not an income account", async () => {
    const expenseAccountId = await leafAccountId(db, organizationId, AccountType.EXPENSE);

    const error = await createProfileAccount(db, organizationId, profileId, {
      accountId: expenseAccountId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("is not an income account");
  });

  test("rejects changing the account to one that is not an income account", async () => {
    const expenseAccountId = await leafAccountId(db, organizationId, AccountType.EXPENSE);

    const { id } = await createProfileAccount(db, organizationId, profileId, {
      accountId: incomeAccountId,
    });

    const error = await db
      .update(profileAccounts)
      .set({ accountId: expenseAccountId })
      .where(eq(profileAccounts.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("is not an income account");
  });
});
