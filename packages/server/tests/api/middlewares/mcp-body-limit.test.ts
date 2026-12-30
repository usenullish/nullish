import { describe, expect, test } from "bun:test";
import { Hono } from "hono";
import { ErrorCode } from "@usenullish/nullish-schema/server";
import type { ApiEnv } from "../../../src/api/types/api";
import { mcpBodyLimitMiddleware } from "../../../src/api/middlewares/mcp-body-limit";

const MAX_SIZE = 4 * 1024 * 1024;

const post = (body: string) => {
  const app = new Hono<ApiEnv>();

  app.on("POST", "/mcp", mcpBodyLimitMiddleware);

  app.post("/mcp", async (context) => context.text(`${(await context.req.text()).length}`));

  return app.request("/mcp", { method: "POST", body });
};

describe("mcpBodyLimitMiddleware", () => {
  test("accepts a request of the maximum size", async () => {
    const response = await post("a".repeat(MAX_SIZE));

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(`${MAX_SIZE}`);
  });

  test("answers 413 to a request larger than the maximum", async () => {
    const response = await post("a".repeat(MAX_SIZE + 1));

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      error: "The request is too large.",
      code: ErrorCode.LIMITED,
    });
  });
});
