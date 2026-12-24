import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { createAuth } from "@usenullish/nullish-auth/server";
import type { StreamOrganizationEvents } from "@usenullish/nullish-schema/events";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import { FsStorageProvider } from "@usenullish/nullish-storage/fs";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envAuthSecret, envAuthUrl } from "@usenullish/nullish-env";
import { defineApi } from "../../src/api";
import { RATE_LIMITS } from "../../src/api/middlewares/rate-limit";
import { resetDb } from "../../../engine/tests/_test-utils";

describe("api rate limit", () => {
  let instance: DbInstance;
  let cookie: string;

  beforeAll(async () => {
    const opened = await openDb();

    if (opened.status === "error") {
      throw opened.err;
    }

    instance = opened.result;

    await resetDb(instance.connection);

    const auth = createAuth({
      db: instance.connection,
      env: {
        signUp: true,
        emailAndPassword: { autoSignIn: true },
        baseURL: envAuthUrl(),
        secret: envAuthSecret(),
      },
    });

    const { headers } = await auth.api.signUpEmail({
      body: { email: "api-rate-limit@test.local", password: "password-1234", name: "api" },
      returnHeaders: true,
    });

    const [sessionCookie] = (headers.get("set-cookie") ?? "").split(";");
    assertNonNullish(sessionCookie);
    cookie = sessionCookie;
  });

  afterAll(async () => {
    await resetDb(instance.connection);
    await instance.close();
  });

  test("limits the requests of a user", async () => {
    const { fetch } = defineApi({
      db: instance,
      jobs: {} as TriggerJobs,
      storage: FsStorageProvider.create(),
      mail: null,
      payments: null,
      events: { organizations: {} as StreamOrganizationEvents },
    });

    const statuses: number[] = [];

    for (const _ of Array.from({ length: RATE_LIMITS.api + 1 })) {
      const response = await fetch(
        new Request("http://localhost/health", { headers: { Cookie: cookie } }),
      );
      statuses.push(response.status);
    }

    expect(statuses.slice(0, RATE_LIMITS.api).every((status) => status === 200)).toBeTrue();
    expect(statuses.at(-1)).toBe(429);
  });
});
