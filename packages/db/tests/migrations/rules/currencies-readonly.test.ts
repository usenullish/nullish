import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { CurrencyType } from "@usenullish/nullish-schema/db";
import { causeMessage, currencies, resetDb, seedUsers, TEST_USER_ID } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const asUser = <T>(
  fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>,
): Promise<T> =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
    return await fn(tx);
  });

describe("core.currencies", () => {
  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await client.close();
  });

  test("lets a user read the currencies", async () => {
    const rows = await asUser((tx) =>
      tx.select().from(currencies).where(eq(currencies.code, "CHF")),
    );

    expect(rows).toHaveLength(1);
  });

  test("rejects a user inserting a currency", async () => {
    const error = await asUser((tx) =>
      tx.insert(currencies).values({ code: "XTS", type: CurrencyType.FIAT, decimals: 2 }),
    ).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("row-level security policy");
  });

  test("does not let a user update a currency", async () => {
    const rows = await asUser((tx) =>
      tx
        .update(currencies)
        .set({ type: CurrencyType.CRYPTO })
        .where(eq(currencies.code, "CHF"))
        .returning(),
    );

    expect(rows).toHaveLength(0);
  });

  test("does not let a user delete a currency", async () => {
    const rows = await asUser((tx) =>
      tx.delete(currencies).where(eq(currencies.code, "SEK")).returning(),
    );

    expect(rows).toHaveLength(0);
  });
});
