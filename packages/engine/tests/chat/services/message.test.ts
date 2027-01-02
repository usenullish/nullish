import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { ApprovalStatus, DbSchema, MessageRole } from "@usenullish/nullish-schema/db";
import { ChatService } from "../../../src/chat/services/chat";
import { MessageService } from "../../../src/chat/services/message";
import type { DbStoreInitArgs } from "../../../src/store";
import { envDbUrl } from "@usenullish/nullish-env";
import { resetDb, seedUsers, TEST_OTHER_USER_ID, TEST_USER_ID } from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const messages = DbSchema.Chat.Messages.MessagesSchema;
const approvals = DbSchema.Chat.Approvals.ApprovalsSchema;

const argsFor = (userId: DbStoreInitArgs["userId"]): DbStoreInitArgs => ({
  db: db as unknown as DbStoreInitArgs["db"],
  userId,
});

const serviceFor = (userId: DbStoreInitArgs["userId"]): ChatService =>
  ChatService.create(argsFor(userId));

const initConversation = async ({
  userId,
  organizationId,
  message,
}: {
  userId: DbStoreInitArgs["userId"];
  organizationId: string | null;
  message: string;
}) => {
  const initialized = await serviceFor(userId).init({
    organizationId,
    conversationId: undefined,
    input: { type: "message", message },
  });

  if (initialized.status === "error") {
    throw initialized.err;
  }

  return initialized.result;
};

describe("MessageService", () => {
  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("record", () => {
    test("appends the messages after the message of the user", async () => {
      const { conversation } = await initConversation({
        userId: TEST_USER_ID,
        organizationId: null,
        message: "Hello",
      });

      const toolCalls = [
        {
          id: "call_1",
          type: "function" as const,
          function: { name: "list_organizations", arguments: "{}" },
        },
      ];

      const service = MessageService.create({
        ...argsFor(TEST_USER_ID),
        conversationId: conversation.id,
      });

      const assistant = await service.record({
        message: { role: MessageRole.ASSISTANT, content: null, toolCalls },
      });
      const tool = await service.record({
        message: { role: MessageRole.TOOL, content: "[]", toolCallId: "call_1" },
      });

      if (assistant.status === "error" || tool.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(assistant.result.position).toBe(1);
      expect(assistant.result.toolCalls).toEqual(toolCalls);
      expect(tool.result.position).toBe(2);
      expect(tool.result.toolCallId).toBe("call_1");
    });
  });

  describe("recordWithApproval", () => {
    const message = {
      role: MessageRole.ASSISTANT,
      content: null,
      toolCalls: [
        {
          id: "call_1",
          type: "function" as const,
          function: { name: "void_invoice", arguments: "{}" },
        },
      ],
    };

    let conversationId: string;

    const messagesOfConversation = () =>
      db.select().from(messages).where(eq(messages.conversationId, conversationId));

    beforeEach(async () => {
      const { conversation } = await initConversation({
        userId: TEST_USER_ID,
        organizationId: null,
        message: "Void the invoice",
      });

      conversationId = conversation.id;
    });

    test("records the message and its pending approval", async () => {
      const result = await MessageService.create({
        ...argsFor(TEST_USER_ID),
        conversationId,
      }).recordWithApproval({ message });

      if (result.status === "error") {
        throw result.err;
      }

      const { message: recorded, approval } = result.result;

      expect(recorded.position).toBe(1);
      expect(recorded.toolCalls).toEqual(message.toolCalls);
      expect(approval.messageId).toBe(recorded.id);
      expect(approval.status).toBe(ApprovalStatus.PENDING);

      expect(await messagesOfConversation()).toHaveLength(2);
      expect(
        await db.select().from(approvals).where(eq(approvals.messageId, recorded.id)),
      ).toHaveLength(1);
    });

    test("records nothing in the conversation of another user", async () => {
      const result = await MessageService.create({
        ...argsFor(TEST_OTHER_USER_ID),
        conversationId,
      }).recordWithApproval({ message });

      expect(result.status).toBe("error");
      expect(await messagesOfConversation()).toHaveLength(1);
    });

    test("does not record the message when its approval fails", async () => {
      await db.execute(
        sql`CREATE FUNCTION public.test_reject_approvals () RETURNS TRIGGER AS $$ BEGIN RAISE EXCEPTION 'rejected'; END; $$ LANGUAGE plpgsql`,
      );
      await db.execute(
        sql`CREATE TRIGGER test_reject_approvals BEFORE INSERT ON chat.approvals FOR EACH ROW EXECUTE FUNCTION public.test_reject_approvals ()`,
      );

      try {
        const result = await MessageService.create({
          ...argsFor(TEST_USER_ID),
          conversationId,
        }).recordWithApproval({ message });

        expect(result.status).toBe("error");
        expect(await messagesOfConversation()).toHaveLength(1);
      } finally {
        await db.execute(sql`DROP FUNCTION public.test_reject_approvals () CASCADE`);
      }
    });
  });
});
