import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { OpenAPIHono } from "@hono/zod-openapi";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { createAuth } from "@usenullish/nullish-auth/server";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import type { PostgresDbInstance } from "@usenullish/nullish-schema/db";
import { assertNonNullish, nonNullish } from "@usenullish/nullish-common";
import type { ApiEnv } from "../../../src/api/types/api";
import { loadDbMiddleware } from "../../../src/api/middlewares/db";
import { loadAuthMiddleware } from "../../../src/api/middlewares/auth";
import { loadCallerMiddleware } from "../../../src/api/middlewares/caller";
import { ClientSummariesHandlers } from "../../../src/api/resources/_organizations+client-summaries";
import {
  createClient,
  createClientBillingSettings,
  createOrganization,
  resetDb,
} from "../../../../engine/tests/_test-utils";
import { envAuthSecret, envAuthUrl } from "@usenullish/nullish-env";

describe("organization client summaries", () => {
  let instance: DbInstance;
  let db: PostgresDbInstance;
  let auth: ReturnType<typeof createAuth>;

  let cookie: string;
  let outsiderCookie: string;
  let organizationId: string;
  let clientId: string;
  let otherClientId: string;
  let settingsId: string;

  const signUp = async ({ email }: { email: string }): Promise<{ id: string; cookie: string }> => {
    const { headers, response } = await auth.api.signUpEmail({
      body: { email, password: "password-1234", name: email },
      returnHeaders: true,
    });

    const [sessionCookie] = (headers.get("set-cookie") ?? "").split(";");
    assertNonNullish(sessionCookie);

    return { id: response.user.id, cookie: sessionCookie };
  };

  const list = async ({ cookie: sessionCookie }: { cookie?: string }): Promise<Response> => {
    const app = new OpenAPIHono<ApiEnv>();

    app.use("*", loadDbMiddleware({ db: instance }));
    app.use("*", loadAuthMiddleware({ db: instance, mail: null }));
    app.use("*", loadCallerMiddleware());

    ClientSummariesHandlers.create({ app }).register();

    return await app.request(
      `/organizations/${organizationId}/billing/client-summaries?limit=100&offset=0&sort=createdAt&direction=asc`,
      { headers: { ...(nonNullish(sessionCookie) && { Cookie: sessionCookie }) } },
    );
  };

  const settingsOfClients = async (
    response: Response,
  ): Promise<{ clientId: string; settingsId: string | null }[]> =>
    ApiSchema.ClientSummaries.GetClientSummariesResponseSchema.parse(
      await response.json(),
    ).data.map(({ client: { id }, billingSettings }) => ({
      clientId: id,
      settingsId: billingSettings?.id ?? null,
    }));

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

    const user = await signUp({ email: "client-summaries@test.local" });
    cookie = user.cookie;

    outsiderCookie = (await signUp({ email: "client-summaries-outsider@test.local" })).cookie;

    organizationId = await createOrganization(db, user.id);

    clientId = await createClient(db, organizationId);
    otherClientId = await createClient(db, organizationId);
    settingsId = await createClientBillingSettings(db, clientId);
  });

  afterAll(async () => {
    await resetDb(db);
    await instance.close();
  });

  test("answers 401 without a session", async () => {
    const response = await list({});

    expect(response.status).toBe(401);
  });

  test("lists the clients with their billing settings", async () => {
    const response = await list({ cookie });

    expect(response.status).toBe(200);
    expect(await settingsOfClients(response)).toEqual([
      { clientId, settingsId },
      { clientId: otherClientId, settingsId: null },
    ]);
  });

  test("lists no client to a user outside the organization", async () => {
    const response = await list({ cookie: outsiderCookie });

    expect(response.status).toBe(200);
    expect(await settingsOfClients(response)).toEqual([]);
  });
});
