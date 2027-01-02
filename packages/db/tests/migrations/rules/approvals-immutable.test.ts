import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { ApprovalStatus } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  approvals,
  causeMessage,
  createApproval,
  createMessage,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_approvals_immutable", () => {
  let approvalId: string;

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

  test("rejects moving a pending approval to another message", async () => {
    const messageId = await createMessage(db);

    const error = await db
      .update(approvals)
      .set({ messageId })
      .where(eq(approvals.id, approvalId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("message_id cannot be changed once set");
  });

  test.each([[ApprovalStatus.GRANTED], [ApprovalStatus.DENIED]])(
    "rejects moving an approval already %s to another message",
    async (status) => {
      await db.update(approvals).set({ status }).where(eq(approvals.id, approvalId));
      const messageId = await createMessage(db);

      const error = await db
        .update(approvals)
        .set({ messageId })
        .where(eq(approvals.id, approvalId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("message_id cannot be changed once set");
    },
  );

  test("rejects moving an approval to another message while granting it", async () => {
    const messageId = await createMessage(db);

    const error = await db
      .update(approvals)
      .set({ messageId, status: ApprovalStatus.GRANTED })
      .where(eq(approvals.id, approvalId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("message_id cannot be changed once set");
  });

  test("allows updating the status of an approval", async () => {
    const [row] = await db
      .update(approvals)
      .set({ status: ApprovalStatus.GRANTED })
      .where(eq(approvals.id, approvalId))
      .returning();

    expect(row?.status).toBe(ApprovalStatus.GRANTED);
  });
});
