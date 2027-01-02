import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApprovalStatus } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  approvals,
  causeMessage,
  conversations,
  createApproval,
  createMessage,
  messages,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("the approval of a message", () => {
  let approvalId: string;
  let messageId: string;
  let conversationId: string;

  const findApproval = () => db.select().from(approvals).where(eq(approvals.id, approvalId));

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

    const [approval] = await findApproval();
    assertNonNullish(approval);
    ({ messageId } = approval);

    const [message] = await db.select().from(messages).where(eq(messages.id, messageId));
    assertNonNullish(message);
    ({ conversationId } = message);
  });

  test("rejects a second approval when the first one is pending", async () => {
    const error = await db
      .insert(approvals)
      .values({ messageId })
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("approvals_message_uidx");
  });

  test.each([[ApprovalStatus.GRANTED], [ApprovalStatus.DENIED]])(
    "rejects a second approval when the first one is already %s",
    async (status) => {
      await db.update(approvals).set({ status }).where(eq(approvals.id, approvalId));

      const error = await db
        .insert(approvals)
        .values({ messageId })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("approvals_message_uidx");
    },
  );

  test("accepts only one of two approvals created at the same time", async () => {
    const otherMessageId = await createMessage(db);

    const results = await Promise.allSettled([
      db.insert(approvals).values({ messageId: otherMessageId }).returning(),
      db.insert(approvals).values({ messageId: otherMessageId }).returning(),
    ]);

    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  });

  test("rejects an approval of a message that does not exist", async () => {
    const error = await db
      .insert(approvals)
      .values({ messageId: crypto.randomUUID() })
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("approvals_message_id_messages_id_fkey");
  });

  test("is deleted with its message", async () => {
    await db.delete(messages).where(eq(messages.id, messageId));

    expect(await findApproval()).toHaveLength(0);
  });

  test("is deleted with its conversation", async () => {
    await db.delete(conversations).where(eq(conversations.id, conversationId));

    expect(await findApproval()).toHaveLength(0);
  });
});
