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
  leafAccountId,
  profiles,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_profiles_account", () => {
  let organizationId: string;
  let clientId: string;
  let incomeAccountId: string;
  let expenseAccountId: string;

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
    incomeAccountId = await leafAccountId(db, organizationId, AccountType.INCOME);
    expenseAccountId = await leafAccountId(db, organizationId, AccountType.EXPENSE);
  });

  test("accepts an income account of the organization without child accounts", async () => {
    const { accountId } = await createProfile(db, organizationId, clientId, {
      accountId: incomeAccountId,
    });

    expect(accountId).toBe(incomeAccountId);
  });

  test("rejects an account that is not an income account", async () => {
    const error = await createProfile(db, organizationId, clientId, {
      accountId: expenseAccountId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("is not an income account of the organization");
  });

  test("rejects an account of another organization", async () => {
    const otherOrganizationId = await createOrganization(db);
    const otherAccountId = await leafAccountId(db, otherOrganizationId, AccountType.INCOME);

    const error = await createProfile(db, organizationId, clientId, {
      accountId: otherAccountId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("is not an income account of the organization");
  });

  test("rejects an account that has child accounts", async () => {
    const { id: parentAccountId } = await accountByCode(db, organizationId, "340");

    const error = await createProfile(db, organizationId, clientId, {
      accountId: parentAccountId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("has child accounts");
  });

  test("rejects changing the account to one that is not an income account", async () => {
    const { id } = await createProfile(db, organizationId, clientId, {
      accountId: incomeAccountId,
    });

    const error = await db
      .update(profiles)
      .set({ accountId: expenseAccountId })
      .where(eq(profiles.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("is not an income account of the organization");
  });

  test("allows clearing the account", async () => {
    const { id } = await createProfile(db, organizationId, clientId, {
      accountId: incomeAccountId,
    });

    const [updated] = await db
      .update(profiles)
      .set({ accountId: null })
      .where(eq(profiles.id, id))
      .returning();

    expect(updated?.accountId).toBeNull();
  });
});
