import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Hono } from "hono";
import { ErrorCode } from "@usenullish/nullish-schema/server";
import type { ApiEnv } from "../../../src/api/types/api";
import {
  MCP_DAILY_RATE_LIMITS,
  MCP_MAX_BATCH_SIZE,
  MCP_RATE_LIMITS,
  mcpRateLimitMiddleware,
  userDailyRateLimitMiddleware,
  userRateLimitMiddleware,
} from "../../../src/api/middlewares/rate-limit";
import { TEST_OTHER_USER_ID, TEST_USER_ID } from "../../../../engine/tests/_test-utils";

const LIMIT = 2;

const createApp = () => {
  const app = new Hono<ApiEnv>();

  app.use("*", async (context, next) => {
    const userId = context.req.header("x-user-id");
    const apiKeyUserId = context.req.header("x-api-key-user-id");

    context.set(
      "caller",
      apiKeyUserId !== undefined
        ? ({ type: "api-key", userId: apiKeyUserId } as ApiEnv["Variables"]["caller"])
        : userId !== undefined
          ? ({ type: "user", userId, user: { id: userId } } as ApiEnv["Variables"]["caller"])
          : null,
    );
    await next();
  });

  app.use("*", userRateLimitMiddleware({ limit: LIMIT }));

  app.get("/", (context) => context.text("passed"));

  return app;
};

const requestAs = ({ app, userId }: { app: Hono<ApiEnv>; userId?: string }) =>
  app.request("/", { headers: userId === undefined ? {} : { "x-user-id": userId } });

const requestTimes = async ({
  app,
  userId,
  times,
}: {
  app: Hono<ApiEnv>;
  userId?: string;
  times: number;
}): Promise<Response[]> => {
  const responses: Response[] = [];

  for (const _ of Array.from({ length: times })) {
    responses.push(await requestAs({ app, userId }));
  }

  return responses;
};

describe("userRateLimitMiddleware", () => {
  test("lets the requests of a user through up to the limit", async () => {
    const app = createApp();

    const responses = await requestTimes({ app, userId: TEST_USER_ID, times: LIMIT });

    expect(responses.map(({ status }) => status)).toEqual([200, 200]);
  });

  test("answers 429 with a limited error once the limit is reached", async () => {
    const app = createApp();
    await requestTimes({ app, userId: TEST_USER_ID, times: LIMIT });

    const response = await requestAs({ app, userId: TEST_USER_ID });

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: "Too many requests. Try again later.",
      code: ErrorCode.LIMITED,
    });
  });

  test("tells when to retry once the limit is reached", async () => {
    const app = createApp();
    await requestTimes({ app, userId: TEST_USER_ID, times: LIMIT });

    const response = await requestAs({ app, userId: TEST_USER_ID });

    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  test("returns the remaining requests in the rate limit headers", async () => {
    const app = createApp();

    const response = await requestAs({ app, userId: TEST_USER_ID });

    expect(response.headers.get("RateLimit")).toMatch(
      new RegExp(`^limit=${LIMIT}, remaining=${LIMIT - 1}, reset=\\d+$`),
    );
    expect(response.headers.get("RateLimit-Policy")).toBe(`${LIMIT};w=60`);
  });

  test("counts the requests of each user separately", async () => {
    const app = createApp();
    await requestTimes({ app, userId: TEST_USER_ID, times: LIMIT + 1 });

    const response = await requestAs({ app, userId: TEST_OTHER_USER_ID });

    expect(response.status).toBe(200);
  });

  test("counts the requests of an API key with those of the session of its user", async () => {
    const app = createApp();
    await requestTimes({ app, userId: TEST_USER_ID, times: LIMIT });

    const response = await app.request("/", { headers: { "x-api-key-user-id": TEST_USER_ID } });

    expect(response.status).toBe(429);
  });

  test("does not count the requests without a caller", async () => {
    const app = createApp();

    const responses = await requestTimes({ app, times: LIMIT + 1 });

    expect(responses.map(({ status }) => status)).toEqual([200, 200, 200]);
  });

  describe("in development", () => {
    const nodeEnv = process.env.NODE_ENV;

    beforeEach(() => {
      process.env.NODE_ENV = "development";
    });

    afterEach(() => {
      process.env.NODE_ENV = nodeEnv;
    });

    test("does not limit the requests of a user", async () => {
      const app = createApp();

      const responses = await requestTimes({ app, userId: TEST_USER_ID, times: LIMIT + 1 });

      expect(responses.map(({ status }) => status)).toEqual([200, 200, 200]);
    });
  });
});

describe("userDailyRateLimitMiddleware", () => {
  test("limits the requests of a user over a day", async () => {
    const app = new Hono<ApiEnv>();

    app.use("*", async (context, next) => {
      context.set("caller", {
        type: "user",
        userId: TEST_USER_ID,
      } as ApiEnv["Variables"]["caller"]);
      await next();
    });

    app.use("*", userDailyRateLimitMiddleware({ limit: LIMIT }));

    app.get("/", (context) => context.text("passed"));

    const responses = await requestTimes({ app, times: LIMIT + 1 });

    expect(responses.map(({ status }) => status)).toEqual([200, 200, 429]);
    expect(responses[0]?.headers.get("RateLimit-Policy")).toBe(`${LIMIT};w=86400`);
  });
});

describe("mcpRateLimitMiddleware", () => {
  const createMcpApp = () => {
    const app = new Hono<ApiEnv>();

    app.use("*", async (context, next) => {
      context.set("caller", {
        type: "api-key",
        userId: context.req.header("x-user-id"),
      } as ApiEnv["Variables"]["caller"]);
      await next();
    });

    app.on("POST", "/mcp", mcpRateLimitMiddleware());

    app.post("/mcp", async (context) => context.text(await context.req.text()));

    return app;
  };

  const toolCall = (name: string) => ({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name, arguments: {} },
  });

  const post = ({
    app,
    body,
    userId = TEST_USER_ID,
  }: {
    app: Hono<ApiEnv>;
    body: string;
    userId?: string;
  }) => app.request("/mcp", { method: "POST", headers: { "x-user-id": userId }, body });

  const callTool = ({ name, ...rest }: { app: Hono<ApiEnv>; name: string; userId?: string }) =>
    post({ ...rest, body: JSON.stringify(toolCall(name)) });

  const callToolTimes = async ({
    times,
    ...rest
  }: {
    app: Hono<ApiEnv>;
    name: string;
    times: number;
  }): Promise<number[]> => {
    const statuses: number[] = [];

    for (const _ of Array.from({ length: times })) {
      const { status } = await callTool(rest);
      statuses.push(status);
    }

    return statuses;
  };

  test.each(Object.entries(MCP_RATE_LIMITS))("limits %s to %d calls", async (name, limit) => {
    const app = createMcpApp();

    const statuses = await callToolTimes({ app, name, times: limit + 1 });

    expect(statuses).toEqual([...Array.from({ length: limit }, () => 200), 429]);
  });

  test.each(Object.entries(MCP_DAILY_RATE_LIMITS))(
    "limits %s to %d calls over a day",
    async (name, limit) => {
      const app = createMcpApp();

      const response = await callTool({ app, name });
      const statuses = await callToolTimes({ app, name, times: limit });

      expect(response.headers.get("RateLimit-Policy")).toBe(`${limit};w=86400`);
      expect(statuses).toEqual([...Array.from({ length: limit - 1 }, () => 200), 429]);
    },
  );

  test("answers with a limited error once the limit is reached", async () => {
    const app = createMcpApp();
    await callTool({ app, name: "generate_organization_export" });

    const response = await callTool({ app, name: "generate_organization_export" });

    expect(await response.json()).toEqual({
      error: "Too many requests. Try again later.",
      code: ErrorCode.LIMITED,
    });
  });

  test("counts every call of a request with several calls", async () => {
    const app = createMcpApp();
    const call = toolCall("generate_organization_export");

    const response = await post({ app, body: JSON.stringify([call, call]) });

    expect(response.status).toBe(429);
  });

  describe("batch size", () => {
    const batch = (size: number) =>
      JSON.stringify(Array.from({ length: size }, () => toolCall("list_invoices")));

    test("accepts a request with the maximum number of messages", async () => {
      const response = await post({ app: createMcpApp(), body: batch(MCP_MAX_BATCH_SIZE) });

      expect(response.status).toBe(200);
    });

    test("refuses a request with more messages than the maximum", async () => {
      const response = await post({ app: createMcpApp(), body: batch(MCP_MAX_BATCH_SIZE + 1) });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "A request cannot contain more than 100 messages.",
        code: ErrorCode.VALIDATION,
      });
    });
  });

  test("counts each tool separately", async () => {
    const app = createMcpApp();
    await callToolTimes({ app, name: "generate_organization_export", times: 2 });

    const response = await callTool({ app, name: "generate_invoice_pdf" });

    expect(response.status).toBe(200);
  });

  test("counts the calls of each user separately", async () => {
    const app = createMcpApp();
    await callToolTimes({ app, name: "generate_organization_export", times: 2 });

    const response = await callTool({
      app,
      name: "generate_organization_export",
      userId: TEST_OTHER_USER_ID,
    });

    expect(response.status).toBe(200);
  });

  test("does not limit the other tools", async () => {
    const app = createMcpApp();

    const statuses = await callToolTimes({ app, name: "list_invoices", times: 20 });

    expect(statuses.every((status) => status === 200)).toBeTrue();
  });

  test.each([
    ["a call", JSON.stringify(toolCall("generate_invoice_pdf"))],
    ["another method", JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })],
    ["an invalid body", "{"],
  ])("passes %s on unchanged", async (_, body) => {
    const response = await post({ app: createMcpApp(), body });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(body);
  });
});
