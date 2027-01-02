import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  type Mock,
  spyOn,
  test,
} from "bun:test";
import { OpenAPIHono } from "@hono/zod-openapi";
import { eq } from "drizzle-orm";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import {
  ApprovalStatus,
  DbSchema,
  MessageRole,
  type PostgresDbInstance,
} from "@usenullish/nullish-schema/db";
import { type Api, ErrorCode } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { ChatService, MessageService } from "@usenullish/nullish-engine/chat";
import type { ApiEnv } from "../../../src/api/types/api";
import { ApprovalsDenyHandlers } from "../../../src/api/resources/_chat+approvals+deny";
import {
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../../../engine/tests/_test-utils";

type DenyApprovalResponse = Api["ApprovalsDeny"]["Server"]["DenyApprovalResponse"];
type Caller = ApiEnv["Variables"]["caller"];

const approvals = DbSchema.Chat.Approvals.ApprovalsSchema;

const userCaller = (userId: string): Caller =>
  ({ type: "user", userId, user: { id: userId } }) as Caller;

describe("deny approval", () => {
  let instance: DbInstance;
  let db: PostgresDbInstance;
  let consoleErrorSpy: Mock<typeof console.error>;

  let conversationId: string;
  let approval: Records["Chat"]["Approvals"]["Select"];

  const deny = async ({
    caller = userCaller(TEST_USER_ID),
    id = approval.id,
    body = { version: 1 },
  }: {
    caller?: Caller;
    id?: string;
    body?: unknown;
  } = {}): Promise<Response> => {
    const app = new OpenAPIHono<ApiEnv>();

    app.use("*", async (context, next) => {
      context.set("db", { connection: db });
      context.set("caller", caller);
      await next();
    });

    ApprovalsDenyHandlers.create({ app }).register();

    return await app.request(`/chat/approvals/${id}/deny`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  };

  const findStatus = async () =>
    (await db.select().from(approvals).where(eq(approvals.id, approval.id)))[0]?.status;

  const write = async ({ id, message }: { id?: string; message: string }): Promise<string> => {
    const initialized = await ChatService.create({ db, userId: TEST_USER_ID }).init({
      organizationId: null,
      conversationId: id,
      input: { type: "message", message },
    });

    if (initialized.status === "error") {
      throw initialized.err;
    }

    return initialized.result.conversation.id;
  };

  beforeAll(async () => {
    const opened = await openDb();

    if (opened.status === "error") {
      throw opened.err;
    }

    instance = opened.result;
    db = instance.connection;

    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await instance.close();
  });

  beforeEach(async () => {
    consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});

    conversationId = await write({ message: "Void the invoice" });

    const recorded = await MessageService.create({
      db,
      userId: TEST_USER_ID,
      conversationId,
    }).recordWithApproval({ message: { role: MessageRole.ASSISTANT, content: "Request" } });

    if (recorded.status === "error") {
      throw recorded.err;
    }

    ({ approval } = recorded.result);
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  test("denies a pending approval of the signed-in user", async () => {
    const response = await deny();

    expect(response.status).toBe(200);

    const body = (await response.json()) as DenyApprovalResponse;

    expect(body.approval).toMatchObject({
      id: approval.id,
      status: ApprovalStatus.DENIED,
      version: 2,
      updatedAt: { __timestamp__: expect.any(String) },
    });
    expect(await findStatus()).toBe(ApprovalStatus.DENIED);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  test.each<[string, Caller]>([
    ["without a session", null],
    [
      "with an API key",
      { type: "api-key", userId: TEST_USER_ID, permissions: {} } as unknown as Caller,
    ],
  ])("answers 401 %s", async (_, caller) => {
    const response = await deny({ caller });

    expect(response.status).toBe(401);
    expect(await findStatus()).toBe(ApprovalStatus.PENDING);
  });

  test.each([
    ["an id that is not a UUID", { id: "not-a-uuid" }],
    ["a body without version", { body: {} }],
    ["a body with a status", { body: { version: 1, status: ApprovalStatus.GRANTED } }],
  ])("answers 400 for %s", async (_, args) => {
    const response = await deny(args);

    expect(response.status).toBe(400);
    expect(await findStatus()).toBe(ApprovalStatus.PENDING);
  });

  test("answers 409 when the approval was already answered", async () => {
    await deny();

    const response = await deny();

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: ErrorCode.CONFLICT });
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  test("answers 409 when the user wrote another message instead", async () => {
    await write({ id: conversationId, message: "Something else" });

    const response = await deny();

    expect(response.status).toBe(409);
    expect(await findStatus()).toBe(ApprovalStatus.SKIPPED);
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  test("does not deny the approval of another user", async () => {
    const response = await deny({ caller: userCaller(TEST_OTHER_USER_ID) });

    expect(response.status).toBe(500);
    expect(await findStatus()).toBe(ApprovalStatus.PENDING);
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  test("fails for an unknown approval", async () => {
    const response = await deny({ id: TEST_MISSING_ID });

    expect(response.status).toBe(500);
    expect(consoleErrorSpy).toHaveBeenCalled();
  });
});
