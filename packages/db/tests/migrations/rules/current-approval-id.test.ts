import { afterAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import type { Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import type { Tx } from "../../../src";

const client = new BunSQL(envDbUrl(), { max: 1 });
const db = drizzle({ client });

const currentApprovalId = async (tx: Pick<Tx, "execute">): Promise<unknown> => {
  const [row] = await tx.execute<{ approvalId: Nullable<string> }>(
    sql`SELECT chat.current_approval_id() AS "approvalId"`,
  );

  return row?.approvalId;
};

describe("chat.current_approval_id", () => {
  const approvalId = crypto.randomUUID();

  afterAll(async () => {
    await client.close();
  });

  test("is null when it is not set", async () => {
    expect(await db.transaction(currentApprovalId)).toBeNull();
  });

  test("is null when it is set to null", async () => {
    const current = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT chat.set_current_approval_id(NULL)`);
      return await currentApprovalId(tx);
    });

    expect(current).toBeNull();
  });

  test("is null when it is not a valid id", async () => {
    const current = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('app.current_approval_id', 'invalid', true)`);
      return await currentApprovalId(tx);
    });

    expect(current).toBeNull();
  });

  test("can be set and read by an authenticated user", async () => {
    const current = await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
      await tx.execute(sql`SELECT chat.set_current_approval_id(${approvalId})`);
      return await currentApprovalId(tx);
    });

    expect(current).toBe(approvalId);
  });

  test("can be cleared in the same transaction", async () => {
    const current = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT chat.set_current_approval_id(${approvalId})`);
      await tx.execute(sql`SELECT chat.set_current_approval_id(NULL)`);
      return await currentApprovalId(tx);
    });

    expect(current).toBeNull();
  });

  test("does not outlive a committed transaction on the same connection", async () => {
    await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT chat.set_current_approval_id(${approvalId})`);
    });

    expect(await db.transaction(currentApprovalId)).toBeNull();
  });

  test("does not outlive a failed transaction on the same connection", async () => {
    await db
      .transaction(async (tx) => {
        await tx.execute(sql`SELECT chat.set_current_approval_id(${approvalId})`);
        throw new Error("Rolled back");
      })
      .catch(() => undefined);

    expect(await db.transaction(currentApprovalId)).toBeNull();
  });
});
