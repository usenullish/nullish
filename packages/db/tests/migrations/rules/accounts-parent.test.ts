import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType } from "@usenullish/nullish-schema/db";
import {
  accounts,
  causeMessage,
  createOrganization,
  leafAccountId,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_accounts_parent", () => {
  let organizationId: string;
  let parentId: string;
  let otherParentId: string;

  const insertAccount = ({ parentId }: { parentId: Nullable<string> }) =>
    db
      .insert(accounts)
      .values({ organizationId, code: crypto.randomUUID(), type: AccountType.ASSET, parentId })
      .returning();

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
    parentId = await leafAccountId(db, organizationId, AccountType.ASSET);

    const otherOrganizationId = await createOrganization(db);
    otherParentId = await leafAccountId(db, otherOrganizationId, AccountType.ASSET);
  });

  test("accepts a parent of the organization", async () => {
    const [row] = await insertAccount({ parentId });

    expect(row?.parentId).toBe(parentId);
  });

  test("accepts an account without a parent", async () => {
    const [row] = await insertAccount({ parentId: null });

    expect(row?.parentId).toBeNull();
  });

  test("rejects a parent of another organization", async () => {
    const error = await insertAccount({ parentId: otherParentId }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization of account");
  });

  test("rejects changing the parent to one of another organization", async () => {
    const [row] = await insertAccount({ parentId });
    assertNonNullish(row);

    const error = await db
      .update(accounts)
      .set({ parentId: otherParentId })
      .where(eq(accounts.id, row.id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization of account");
  });
});
