import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType } from "@usenullish/nullish-schema/db";
import {
  accountAggregates,
  causeMessage,
  createOrganization,
  createPeriod,
  leafAccountId,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const asUser = <T>({
  userId,
  fn,
}: {
  userId: string;
  fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>;
}): Promise<T> =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    return await fn(tx);
  });

describe("account aggregates permissions", () => {
  let organizationId: string;
  let periodId: string;
  let assetId: string;
  let incomeId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db);
    periodId = await createPeriod(db, organizationId, {
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });
    assetId = await leafAccountId(db, organizationId, AccountType.ASSET);
    incomeId = await leafAccountId(db, organizationId, AccountType.INCOME);

    await db
      .insert(accountAggregates)
      .values({ organizationId, accountId: assetId, periodId, totalDebit: 10000n });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("lets a member read the aggregates of an account of their organization", async () => {
    const rows = await asUser({
      userId: TEST_USER_ID,
      fn: (tx) =>
        tx.select().from(accountAggregates).where(eq(accountAggregates.accountId, assetId)),
    });

    expect(rows).toMatchObject([{ periodId, totalDebit: 10000n, totalCredit: 0n }]);
  });

  test("hides the aggregates from a user who is not a member", async () => {
    const rows = await asUser({
      userId: TEST_OTHER_USER_ID,
      fn: (tx) =>
        tx.select().from(accountAggregates).where(eq(accountAggregates.accountId, assetId)),
    });

    expect(rows).toHaveLength(0);
  });

  test("rejects a member inserting aggregates", async () => {
    const error = await asUser({
      userId: TEST_USER_ID,
      fn: (tx) =>
        tx.insert(accountAggregates).values({ organizationId, accountId: incomeId, periodId }),
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("permission denied");
  });

  test("rejects a member updating aggregates", async () => {
    const error = await asUser({
      userId: TEST_USER_ID,
      fn: (tx) =>
        tx
          .update(accountAggregates)
          .set({ totalDebit: 1n })
          .where(eq(accountAggregates.accountId, assetId)),
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("permission denied");
  });

  test("rejects a member deleting aggregates", async () => {
    const error = await asUser({
      userId: TEST_USER_ID,
      fn: (tx) => tx.delete(accountAggregates).where(eq(accountAggregates.accountId, assetId)),
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("permission denied");
  });
});
