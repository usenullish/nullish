import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import type { Nullable } from "@usenullish/nullish-common";
import { ApprovalStatus } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  approvals,
  createApproval,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const canWrite = async ({
  caller,
  approvalId = null,
  userId = TEST_USER_ID,
}: {
  caller: Nullable<string>;
  approvalId?: Nullable<string>;
  userId?: Nullable<string>;
}): Promise<unknown> =>
  await db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    await tx.execute(sql`SELECT auth.set_current_caller(${caller})`);
    await tx.execute(sql`SELECT chat.set_current_approval_id(${approvalId})`);

    const [row] = await tx.execute<{ canWrite: boolean }>(
      sql`SELECT auth.current_caller_can_write() AS "canWrite"`,
    );

    return row?.canWrite;
  });

describe("auth.current_caller_can_write", () => {
  let approvalId: string;

  const setStatus = (status: ApprovalStatus) =>
    db.update(approvals).set({ status }).where(eq(approvals.id, approvalId));

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    approvalId = await createApproval(db);
  });

  test("allows the user without an approval", async () => {
    expect(await canWrite({ caller: "user" })).toBe(true);
  });

  test("allows the assistant with a granted approval", async () => {
    await setStatus(ApprovalStatus.GRANTED);

    expect(await canWrite({ caller: "assistant", approvalId })).toBe(true);
  });

  test("refuses the assistant without an approval", async () => {
    expect(await canWrite({ caller: "assistant" })).toBe(false);
  });

  test("refuses the assistant with a pending approval", async () => {
    expect(await canWrite({ caller: "assistant", approvalId })).toBe(false);
  });

  test("refuses the assistant with a denied approval", async () => {
    await setStatus(ApprovalStatus.DENIED);

    expect(await canWrite({ caller: "assistant", approvalId })).toBe(false);
  });

  test("refuses the assistant with a skipped approval", async () => {
    await setStatus(ApprovalStatus.SKIPPED);

    expect(await canWrite({ caller: "assistant", approvalId })).toBe(false);
  });

  test("refuses the assistant with an approval that does not exist", async () => {
    expect(await canWrite({ caller: "assistant", approvalId: crypto.randomUUID() })).toBe(false);
  });

  test("refuses the assistant with the granted approval of another user", async () => {
    await setStatus(ApprovalStatus.GRANTED);

    expect(await canWrite({ caller: "assistant", approvalId, userId: TEST_OTHER_USER_ID })).toBe(
      false,
    );
  });

  test("refuses the assistant with a granted approval when nobody is signed in", async () => {
    await setStatus(ApprovalStatus.GRANTED);

    expect(await canWrite({ caller: "assistant", approvalId, userId: null })).toBe(false);
  });

  test("refuses the assistant without an approval when another one is granted", async () => {
    await setStatus(ApprovalStatus.GRANTED);

    expect(await canWrite({ caller: "assistant" })).toBe(false);
  });

  test("refuses the assistant with a pending approval when another one is granted", async () => {
    await setStatus(ApprovalStatus.GRANTED);

    expect(await canWrite({ caller: "assistant", approvalId: await createApproval(db) })).toBe(
      false,
    );
  });

  test("allows the user whatever the approval", async () => {
    await setStatus(ApprovalStatus.DENIED);

    expect(await canWrite({ caller: "user", approvalId })).toBe(true);
  });

  test.each([[null], [""], ["unknown"], ["User"], ["ASSISTANT"]])(
    "refuses the caller %p",
    async (caller) => {
      await setStatus(ApprovalStatus.GRANTED);

      expect(await canWrite({ caller, approvalId })).toBe(false);
    },
  );
});
