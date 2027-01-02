import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { ApprovalStatus, DbSchema, MessageRole } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbCollectionMessageSummaries } from "../../../src/chat/composites/message-summaries";
import { DbConversations } from "../../../src/chat/records/conversations";
import { MessageService } from "../../../src/chat/services/message";
import type { DbStoreInitArgs } from "../../../src/store";
import { resetDb, seedUsers, TEST_OTHER_USER_ID, TEST_USER_ID } from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const approvals = DbSchema.Chat.Approvals.ApprovalsSchema;

const argsFor = (userId: DbStoreInitArgs["userId"]): DbStoreInitArgs => ({
  db: db as unknown as DbStoreInitArgs["db"],
  userId,
});

describe("DbCollectionMessageSummaries", () => {
  let conversationId: string;
  let approvalId: string;

  const list = async ({
    userId = TEST_USER_ID,
    limit = 100,
    filters,
  }: {
    userId?: DbStoreInitArgs["userId"];
    limit?: number;
    filters?: { approvalStatus: ApprovalStatus };
  } = {}) => {
    const result = await DbCollectionMessageSummaries.create({
      ...argsFor(userId),
      foreignKeyId: conversationId,
    }).list({
      pagination: { limit, offset: 0 },
      sort: { field: "position", direction: "asc" },
      filters,
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result.data.map(({ message: { content }, approval }) => ({
      content,
      status: approval?.status ?? null,
    }));
  };

  const answer = async (status: ApprovalStatus) => {
    await db.update(approvals).set({ status }).where(eq(approvals.id, approvalId));
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    const created = await DbConversations.create(argsFor(TEST_USER_ID)).insert({
      values: { organizationId: null, title: null },
    });

    if (created.status === "error") {
      throw created.err;
    }

    conversationId = created.result.id;

    const service = MessageService.create({ ...argsFor(TEST_USER_ID), conversationId });

    await service.record({ message: { role: MessageRole.USER, content: "Question" } });

    const requested = await service.recordWithApproval({
      message: { role: MessageRole.ASSISTANT, content: "Request" },
    });

    if (requested.status === "error") {
      throw requested.err;
    }

    approvalId = requested.result.approval.id;
  });

  test("returns the messages with their approval, if any", async () => {
    expect(await list()).toEqual([
      { content: "Question", status: null },
      { content: "Request", status: ApprovalStatus.PENDING },
    ]);
  });

  test("returns at most limit messages", async () => {
    expect(await list({ limit: 1 })).toEqual([{ content: "Question", status: null }]);
  });

  test("returns nothing for the conversation of another user", async () => {
    expect(await list({ userId: TEST_OTHER_USER_ID })).toEqual([]);
  });

  describe("approvalStatus filter", () => {
    const filters = { approvalStatus: ApprovalStatus.GRANTED };

    test("keeps the messages without an approval and those with the status", async () => {
      await answer(ApprovalStatus.GRANTED);

      expect(await list({ filters })).toEqual([
        { content: "Question", status: null },
        { content: "Request", status: ApprovalStatus.GRANTED },
      ]);
    });

    test("leaves out a message whose approval is still pending", async () => {
      expect(await list({ filters })).toEqual([{ content: "Question", status: null }]);
    });

    test.each([ApprovalStatus.DENIED, ApprovalStatus.SKIPPED])(
      "leaves out a message whose approval is %s",
      async (status) => {
        await answer(status);

        expect(await list({ filters })).toEqual([{ content: "Question", status: null }]);
      },
    );
  });
});
