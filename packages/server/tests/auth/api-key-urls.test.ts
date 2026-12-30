import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { createAuth } from "@usenullish/nullish-auth/server";
import { assertNonNullish, nonNullish } from "@usenullish/nullish-common";
import { envAuthSecret, envAuthUrl } from "@usenullish/nullish-env";
import { resetDb } from "../../../engine/tests/_test-utils";

const ORIGIN = "http://localhost:5173";

describe("API key URLs of better-auth", () => {
  let instance: DbInstance;
  let auth: ReturnType<typeof createAuth>;
  let cookie: string;
  let userId: string;

  const request = async ({
    path,
    method,
  }: {
    path: string;
    method: "GET" | "POST";
  }): Promise<number> => {
    const { status } = await auth.handler(
      new Request(`${ORIGIN}/auth${path}`, {
        method,
        headers: { Cookie: cookie, Origin: ORIGIN, "Content-Type": "application/json" },
        ...(method === "POST" && { body: JSON.stringify({ name: "Test" }) }),
      }),
    );

    return status;
  };

  beforeAll(async () => {
    const opened = await openDb();

    if (opened.status === "error") {
      throw opened.err;
    }

    instance = opened.result;

    await resetDb(instance.connection);

    auth = createAuth({
      db: instance.connection,
      env: {
        signUp: true,
        emailAndPassword: { autoSignIn: true },
        baseURL: envAuthUrl(),
        secret: envAuthSecret(),
      },
    });

    const { headers, response } = await auth.api.signUpEmail({
      body: { email: "api-key-urls@test.local", password: "password-1234", name: "Test" },
      returnHeaders: true,
    });

    const [sessionCookie] = (headers.get("set-cookie") ?? "").split(";");
    assertNonNullish(sessionCookie);

    cookie = sessionCookie;
    userId = response.user.id;
  });

  afterAll(async () => {
    await resetDb(instance.connection);
    await instance.close();
  });

  test("are all closed to a signed-in user", async () => {
    const paths = Object.values(auth.api)
      .map(({ path }) => path)
      .filter(nonNullish)
      .filter((path) => path.startsWith("/api-key/"));

    expect(paths).toContain("/api-key/create");

    for (const path of paths) {
      expect(await request({ path, method: "GET" })).toBe(404);
      expect(await request({ path, method: "POST" })).toBe(404);
    }
  });

  test("leave the other URLs open", async () => {
    expect(await request({ path: "/list-sessions", method: "GET" })).toBe(200);
  });

  test("do not affect the API keys created by the server", async () => {
    const { key } = await auth.api.createApiKey({ body: { userId, name: "Test" } });

    const { valid } = await auth.api.verifyApiKey({ body: { key } });

    expect(valid).toBeTrue();
  });
});
