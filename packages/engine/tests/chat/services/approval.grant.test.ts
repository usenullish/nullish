import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { ApprovalStatus, CallerType, DbSchema, MessageRole } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbConversations } from "../../../src/chat/records/conversations";
import { GrantApprovalService } from "../../../src/chat/services/approval.grant";
import { MessageService } from "../../../src/chat/services/message";
import { EngineError } from "../../../src/errors";
import type { DbStoreInitArgs } from "../../../src/store";
import {
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const approvals = DbSchema.Chat.Approvals.ApprovalsSchema;

const args: DbStoreInitArgs = {
  db: db as unknown as DbStoreInitArgs["db"],
  userId: TEST_USER_ID,
};

const TOOL_CALLS = [
  {
    id: "call_1",
    type: "function" as const,
    function: { name: "void_invoice", arguments: '{"id":"1"}' },
  },
];

describe("GrantApprovalService", () => {
  let conversationId: string;
  let messageId: string;
  let approvalId: string;

  const createConversation = async (): Promise<string> => {
    const created = await DbConversations.create(args).insert({
      values: { organizationId: null, title: null },
    });

    if (created.status === "error") {
      throw created.err;
    }

    return created.result.id;
  };

  const requestApproval = async (toolCalls: typeof TOOL_CALLS | null = TOOL_CALLS) => {
    const recorded = await MessageService.create({ ...args, conversationId }).recordWithApproval({
      message: { role: MessageRole.ASSISTANT, content: null, toolCalls },
    });

    if (recorded.status === "error") {
      throw recorded.err;
    }

    return recorded.result;
  };

  const grant = ({
    id = approvalId,
    conversation = conversationId,
    version = 1,
    ...rest
  }: {
    id?: string;
    conversation?: string;
    version?: number;
  } & Partial<Pick<DbStoreInitArgs, "userId" | "caller">> = {}) =>
    GrantApprovalService.create({ ...args, ...rest, approvalId: id }).grant({
      conversationId: conversation,
      version,
    });

  const findStatus = async (id = approvalId) =>
    (await db.select().from(approvals).where(eq(approvals.id, id)))[0]?.status;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    conversationId = await createConversation();

    const { message, approval } = await requestApproval();

    messageId = message.id;
    approvalId = approval.id;
  });

  test("grants the approval and returns its message and tool calls", async () => {
    const granted = await grant();

    if (granted.status === "error") {
      throw granted.err;
    }

    expect(granted.result.message.id).toBe(messageId);
    expect(granted.result.toolCalls).toEqual(TOOL_CALLS);
    expect(await findStatus()).toBe(ApprovalStatus.GRANTED);
  });

  test("grants only once", async () => {
    await grant();

    expect((await grant({ version: 2 })).status).toBe("error");
  });

  test("refuses the approval of another conversation", async () => {
    const granted = await grant({ conversation: await createConversation() });

    if (granted.status === "success") {
      throw new Error("The approval should not be granted.");
    }

    expect(granted.err).toBeInstanceOf(EngineError);
    expect(await findStatus()).toBe(ApprovalStatus.PENDING);
  });

  test("refuses an approval without tool calls", async () => {
    const { approval } = await requestApproval(null);

    expect((await grant({ id: approval.id })).status).toBe("error");
    expect(await findStatus(approval.id)).toBe(ApprovalStatus.PENDING);
  });

  test.each<[string, Parameters<typeof grant>[0]]>([
    ["another user", { userId: TEST_OTHER_USER_ID }],
    ["the assistant", { caller: { type: CallerType.ASSISTANT, approvalId: null } }],
    ["an outdated version", { version: 99 }],
    ["an unknown approval", { id: TEST_MISSING_ID }],
  ])("refuses %s", async (_, overrides) => {
    expect((await grant(overrides)).status).toBe("error");
    expect(await findStatus()).toBe(ApprovalStatus.PENDING);
  });
});
