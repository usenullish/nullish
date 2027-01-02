import { afterAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import type { Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CallerType } from "@usenullish/nullish-schema/db";
import { TEST_USER_ID } from "../../../admin/tests/_test-utils";
import { type DbCaller, DbUserContext, type Tx } from "../../src";

const client = new BunSQL(envDbUrl(), { max: 1 });
const db = drizzle({ client });

class TestContext extends DbUserContext {
  static create(args: { caller?: DbCaller } = {}): TestContext {
    return new this({ db, userId: TEST_USER_ID, ...args });
  }

  async exec<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return await this._withAuth(fn);
  }
}

const currentCaller = async (tx: Pick<Tx, "execute">) => {
  const [row] = await tx.execute<{ caller: Nullable<string>; approvalId: Nullable<string> }>(
    sql`SELECT auth.current_caller() AS "caller", chat.current_approval_id() AS "approvalId"`,
  );

  return { caller: row?.caller, approvalId: row?.approvalId };
};

describe("DbUserContext", () => {
  const approvalId = crypto.randomUUID();

  afterAll(async () => {
    await client.close();
  });

  test("sets the user as the caller by default", async () => {
    expect(await TestContext.create().exec(currentCaller)).toEqual({
      caller: "user",
      approvalId: null,
    });
  });

  test("sets the user as the caller", async () => {
    const context = TestContext.create({ caller: { type: CallerType.USER } });

    expect(await context.exec(currentCaller)).toEqual({ caller: "user", approvalId: null });
  });

  test("sets the assistant and its approval", async () => {
    const context = TestContext.create({ caller: { type: CallerType.ASSISTANT, approvalId } });

    expect(await context.exec(currentCaller)).toEqual({ caller: "assistant", approvalId });
  });

  test("sets the assistant without an approval", async () => {
    const context = TestContext.create({
      caller: { type: CallerType.ASSISTANT, approvalId: null },
    });

    expect(await context.exec(currentCaller)).toEqual({ caller: "assistant", approvalId: null });
  });

  test("forgets the caller and the approval once the transaction ends", async () => {
    await TestContext.create({ caller: { type: CallerType.ASSISTANT, approvalId } }).exec(
      currentCaller,
    );

    expect(await currentCaller(db)).toEqual({ caller: null, approvalId: null });
  });
});
