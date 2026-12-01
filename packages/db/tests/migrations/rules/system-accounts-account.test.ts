import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType } from "@usenullish/nullish-schema/db";
import {
  accounts,
  causeMessage,
  createOrganization,
  leafAccountId,
  resetDb,
  seedUsers,
  systemAccountId,
  systemAccounts,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_system_accounts_account", () => {
  let organizationId: string;
  let id: string;

  const setAccount = (accountId: string) =>
    db.update(systemAccounts).set({ accountId }).where(eq(systemAccounts.id, id)).returning();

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
    id = await systemAccountId(db, organizationId);
  });

  test("accepts an account of the organization", async () => {
    const [account] = await db
      .insert(accounts)
      .values({ organizationId, code: crypto.randomUUID(), type: AccountType.ASSET })
      .returning();
    assertNonNullish(account);

    const [row] = await setAccount(account.id);

    expect(row?.accountId).toBe(account.id);
  });

  test("rejects an account of another organization", async () => {
    const otherOrganizationId = await createOrganization(db);
    const otherAccountId = await leafAccountId(db, otherOrganizationId, AccountType.ASSET);

    const error = await setAccount(otherAccountId).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization of system account");
  });
});
