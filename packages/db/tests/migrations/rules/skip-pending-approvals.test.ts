import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApprovalStatus, MessageRole } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  approvals,
  causeMessage,
  createApproval,
  messages,
  resetDb,
  seedUsers,
  TEST_USER_ID,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const findApproval = async (approvalId: string) => {
  const [row] = await db
    .select({
      status: approvals.status,
      version: approvals.version,
      conversationId: messages.conversationId,
    })
    .from(approvals)
    .innerJoin(messages, eq(messages.id, approvals.messageId))
    .where(eq(approvals.id, approvalId));
  assertNonNullish(row);
  return row;
};

const statusOf = async (approvalId: string) => (await findApproval(approvalId)).status;

const answer = ({ approvalId, status }: { approvalId: string; status: ApprovalStatus }) =>
  db.update(approvals).set({ status }).where(eq(approvals.id, approvalId));

describe("skip_pending_approvals", () => {
  let approvalId: string;
  let conversationId: string;

  const messageValues = ({ role, position = 1 }: { role: MessageRole; position?: number }) => ({
    conversationId,
    position,
    role,
    content: "Message",
  });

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
    ({ conversationId } = await findApproval(approvalId));
  });

  test("skips a pending approval when the user writes a message", async () => {
    const { version } = await findApproval(approvalId);

    await db.insert(messages).values(messageValues({ role: MessageRole.USER }));

    expect(await findApproval(approvalId)).toMatchObject({
      status: ApprovalStatus.SKIPPED,
      version: version + 1,
    });
  });

  test("skips it when the message is written with the rights of the user", async () => {
    await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
      await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
      await tx.insert(messages).values(messageValues({ role: MessageRole.USER }));
    });

    expect(await statusOf(approvalId)).toBe(ApprovalStatus.SKIPPED);
  });

  test("refuses to grant the approval afterwards", async () => {
    await db.insert(messages).values(messageValues({ role: MessageRole.USER }));

    const error = await answer({ approvalId, status: ApprovalStatus.GRANTED }).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("Invalid approval status transition: skipped -> granted");
  });

  test.each([[MessageRole.ASSISTANT], [MessageRole.TOOL]])(
    "keeps the approval pending when a message of the %s is added",
    async (role) => {
      await db.insert(messages).values(messageValues({ role }));

      expect(await statusOf(approvalId)).toBe(ApprovalStatus.PENDING);
    },
  );

  test.each([[ApprovalStatus.GRANTED], [ApprovalStatus.DENIED]])(
    "does not change an approval already %s",
    async (status) => {
      await answer({ approvalId, status });
      const answered = await findApproval(approvalId);

      await db.insert(messages).values(messageValues({ role: MessageRole.USER }));

      expect(await findApproval(approvalId)).toEqual(answered);
    },
  );

  test("skips every pending approval of the conversation", async () => {
    const [message] = await db
      .insert(messages)
      .values(messageValues({ role: MessageRole.ASSISTANT }))
      .returning();
    assertNonNullish(message);

    const [other] = await db.insert(approvals).values({ messageId: message.id }).returning();
    assertNonNullish(other);

    await db.insert(messages).values(messageValues({ role: MessageRole.USER, position: 2 }));

    expect(await statusOf(approvalId)).toBe(ApprovalStatus.SKIPPED);
    expect(await statusOf(other.id)).toBe(ApprovalStatus.SKIPPED);
  });

  test("does not change the approval of another conversation", async () => {
    const otherApprovalId = await createApproval(db);

    await db.insert(messages).values(messageValues({ role: MessageRole.USER }));

    expect(await statusOf(otherApprovalId)).toBe(ApprovalStatus.PENDING);
  });
});
