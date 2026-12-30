import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { Hono } from "hono";
import { sql } from "drizzle-orm";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { createAuth } from "@usenullish/nullish-auth/server";
import { assertNonNullish, nonNullish } from "@usenullish/nullish-common";
import { envAuthSecret, envAuthUrl } from "@usenullish/nullish-env";
import { ApiKeyAction, ApiKeyResource } from "@usenullish/nullish-schema/auth";
import type { PostgresDbInstance } from "@usenullish/nullish-schema/db";
import { ErrorCode } from "@usenullish/nullish-schema/server";
import type { ApiEnv } from "../../../src/api/types/api";
import { loadCallerMiddleware } from "../../../src/api/middlewares/caller";
import { assertPasswordMiddleware } from "../../../src/api/middlewares/password";
import { resetDb } from "../../../../engine/tests/_test-utils";

const PASSWORD = "password-1234";

describe("password", () => {
  let instance: DbInstance;
  let db: PostgresDbInstance;
  let auth: ReturnType<typeof createAuth>;

  let cookie: string;
  let userId: string;

  const request = async ({
    headers,
    body,
  }: {
    headers?: Record<string, string>;
    body: string;
  }): Promise<Response> => {
    const app = new Hono<ApiEnv>();

    app.use("*", async (context, next) => {
      context.set("auth", auth);
      await next();
    });
    app.use("*", loadCallerMiddleware());

    app.post("/protected", assertPasswordMiddleware, async (context) =>
      context.json(await context.req.json()),
    );

    return await app.request("/protected", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(nonNullish(headers) && headers) },
      body,
    });
  };

  beforeAll(async () => {
    const opened = await openDb();

    if (opened.status === "error") {
      throw opened.err;
    }

    instance = opened.result;
    db = instance.connection;
    auth = createAuth({
      db,
      env: {
        signUp: true,
        emailAndPassword: { autoSignIn: true },
        baseURL: envAuthUrl(),
        secret: envAuthSecret(),
      },
    });

    await resetDb(db);
    await db.execute(sql`TRUNCATE auth.apikeys;`);

    const email = "password@test.local";

    const { headers, response } = await auth.api.signUpEmail({
      body: { email, password: PASSWORD, name: email },
      returnHeaders: true,
    });

    const [sessionCookie] = (headers.get("set-cookie") ?? "").split(";");
    assertNonNullish(sessionCookie);

    cookie = sessionCookie;
    userId = response.user.id;
  });

  afterAll(async () => {
    await db.execute(sql`TRUNCATE auth.apikeys;`);
    await resetDb(db);
    await instance.close();
  });

  test("lets a request with the password through and leaves its body to the route", async () => {
    const body = { password: PASSWORD, name: "Test" };

    const response = await request({ headers: { Cookie: cookie }, body: JSON.stringify(body) });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(body);
  });

  test("answers 422 to a wrong password", async () => {
    const response = await request({
      headers: { Cookie: cookie },
      body: JSON.stringify({ password: "wrong-password" }),
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      error: "Invalid password",
      code: ErrorCode.INVALID_PASSWORD,
    });
  });

  test.each([
    ["without a password", JSON.stringify({ name: "Test" })],
    ["with an empty password", JSON.stringify({ password: "" })],
    ["which is not valid JSON", "{ invalid"],
  ])("answers 400 to a body %s", async (_, body) => {
    const response = await request({ headers: { Cookie: cookie }, body });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Bad Request", code: ErrorCode.VALIDATION });
  });

  test("answers 401 without a session", async () => {
    const response = await request({ body: JSON.stringify({ password: PASSWORD }) });

    expect(response.status).toBe(401);
  });

  test("answers 401 to an api key", async () => {
    const { key } = await auth.api.createApiKey({
      body: {
        userId,
        name: "Api",
        permissions: { [ApiKeyResource.API]: [ApiKeyAction.READ, ApiKeyAction.WRITE] },
      },
    });

    const response = await request({
      headers: { Authorization: `Bearer ${key}` },
      body: JSON.stringify({ password: PASSWORD }),
    });

    expect(response.status).toBe(401);
  });

  describe("with an unexpected error", () => {
    afterEach(() => {
      spyOn(console, "error").mockRestore();
      spyOn(auth.api, "verifyPassword").mockRestore();
    });

    test("answers 500 without exposing the error and logs it", async () => {
      const consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      const err = new Error("Connection lost");

      spyOn(auth.api, "verifyPassword").mockRejectedValue(err);

      const response = await request({
        headers: { Cookie: cookie },
        body: JSON.stringify({ password: PASSWORD }),
      });

      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({
        error: "Internal server error",
        code: ErrorCode.UNEXPECTED,
      });
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).toHaveBeenCalledWith(err);
    });
  });
});
