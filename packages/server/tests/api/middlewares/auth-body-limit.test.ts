import { describe, expect, test } from "bun:test";
import { Hono } from "hono";
import { ErrorCode } from "@usenullish/nullish-schema/server";
import type { ApiEnv } from "../../../src/api/types/api";
import { authBodyLimitMiddleware } from "../../../src/api/middlewares/auth-body-limit";

const MAX_SIZE = 64 * 1024;

const post = ({ body, headers }: { body: string; headers?: Record<string, string> }) => {
  const app = new Hono<ApiEnv>();

  app.on("POST", "/auth/*", authBodyLimitMiddleware);

  app.on(["POST", "GET"], "/auth/*", async ({ req: { raw } }) => {
    const { length } = await raw.text();
    return new Response(`${length}`);
  });

  return app.request("/auth/sign-in/email", { method: "POST", body, headers });
};

describe("authBodyLimitMiddleware", () => {
  describe.each([
    ["with a content length", (size: number) => ({ "Content-Length": `${size}` })],
    ["without a content length", () => undefined],
  ])("%s", (_, headers) => {
    test("accepts a request of the maximum size", async () => {
      const response = await post({ body: "a".repeat(MAX_SIZE), headers: headers(MAX_SIZE) });

      expect(response.status).toBe(200);
      expect(await response.text()).toBe(`${MAX_SIZE}`);
    });

    test("answers 413 to a request larger than the maximum", async () => {
      const size = MAX_SIZE + 1;
      const response = await post({ body: "a".repeat(size), headers: headers(size) });

      expect(response.status).toBe(413);
      expect(await response.json()).toEqual({
        error: "The request is too large.",
        code: ErrorCode.LIMITED,
      });
    });
  });
});
