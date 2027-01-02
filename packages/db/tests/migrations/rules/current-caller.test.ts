import { afterAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import type { Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import type { Tx } from "../../../src";

const client = new BunSQL(envDbUrl(), { max: 1 });
const db = drizzle({ client });

const currentCaller = async (tx: Pick<Tx, "execute">): Promise<unknown> => {
  const [row] = await tx.execute<{ caller: Nullable<string> }>(
    sql`SELECT auth.current_caller() AS "caller"`,
  );

  return row?.caller;
};

describe("auth.current_caller", () => {
  afterAll(async () => {
    await client.close();
  });

  test("is null when it is not set", async () => {
    const caller = await db.transaction(currentCaller);

    expect(caller).toBeNull();
  });

  test("is null when it is empty", async () => {
    const caller = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT auth.set_current_caller('')`);
      return await currentCaller(tx);
    });

    expect(caller).toBeNull();
  });

  test("can be set and read by an authenticated user", async () => {
    const caller = await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
      await tx.execute(sql`SELECT auth.set_current_caller('assistant')`);
      return await currentCaller(tx);
    });

    expect(caller).toBe("assistant");
  });

  test("does not outlive a committed transaction on the same connection", async () => {
    await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT auth.set_current_caller('assistant')`);
    });

    const caller = await db.transaction(currentCaller);

    expect(caller).toBeNull();
  });

  test("does not outlive a failed transaction on the same connection", async () => {
    await db
      .transaction(async (tx) => {
        await tx.execute(sql`SELECT auth.set_current_caller('assistant')`);
        throw new Error("Rolled back");
      })
      .catch(() => undefined);

    const caller = await db.transaction(currentCaller);

    expect(caller).toBeNull();
  });
});
