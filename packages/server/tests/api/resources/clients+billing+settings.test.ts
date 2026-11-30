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
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { createAuth } from "@usenullish/nullish-auth/server";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { AccountType, DbSchema, type PostgresDbInstance } from "@usenullish/nullish-schema/db";
import { assertNonNullish, nonNullish } from "@usenullish/nullish-common";
import { eq } from "drizzle-orm";
import type { ApiEnv } from "../../../src/api/types/api";
import { loadDbMiddleware } from "../../../src/api/middlewares/db";
import { loadAuthMiddleware } from "../../../src/api/middlewares/auth";
import { loadCallerMiddleware } from "../../../src/api/middlewares/caller";
import { ClientBillingSettingsHandlers } from "../../../src/api/resources/_clients+billing+settings";
import {
  createClient,
  createClientBillingSettings,
  createOrganization,
  leafAccountId,
  resetDb,
} from "../../../../engine/tests/_test-utils";
import { envAuthSecret, envAuthUrl } from "@usenullish/nullish-env";

const clientBillingSettings = DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema;

const LIST_QUERY = "limit=100&offset=0&sort=createdAt&direction=asc";

describe("client billing settings", () => {
  let instance: DbInstance;
  let db: PostgresDbInstance;
  let auth: ReturnType<typeof createAuth>;

  let owner: { id: string; cookie: string };
  let outsider: { id: string; cookie: string };
  let organizationId: string;
  let clientId: string;

  let consoleErrorSpy: Mock<typeof console.error>;

  const signUp = async ({ email }: { email: string }): Promise<{ id: string; cookie: string }> => {
    const { headers, response } = await auth.api.signUpEmail({
      body: { email, password: "password-1234", name: email },
      returnHeaders: true,
    });

    const [sessionCookie] = (headers.get("set-cookie") ?? "").split(";");
    assertNonNullish(sessionCookie);

    return { id: response.user.id, cookie: sessionCookie };
  };

  const request = async ({
    path,
    method,
    cookie,
    body,
  }: {
    path: string;
    method: "GET" | "POST" | "PATCH" | "DELETE";
    cookie?: string;
    body?: unknown;
  }): Promise<Response> => {
    const app = new OpenAPIHono<ApiEnv>();

    app.use("*", loadDbMiddleware({ db: instance }));
    app.use("*", loadAuthMiddleware({ db: instance, mail: null }));
    app.use("*", loadCallerMiddleware());

    ClientBillingSettingsHandlers.create({ app }).register();

    return await app.request(path, {
      method,
      headers: {
        ...(nonNullish(cookie) && { Cookie: cookie }),
        ...(nonNullish(body) && { "Content-Type": "application/json" }),
      },
      ...(nonNullish(body) && { body: JSON.stringify(body) }),
    });
  };

  const create = ({ cookie, body }: { cookie?: string; body: unknown }): Promise<Response> =>
    request({
      path: `/billing/clients/${clientId}/billing-settings`,
      method: "POST",
      cookie,
      body,
    });

  const paymentTerms = async (id: string): Promise<(number | null)[]> => {
    const rows = await db
      .select()
      .from(clientBillingSettings)
      .where(eq(clientBillingSettings.id, id));
    return rows.map(({ paymentTermDays }) => paymentTermDays);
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

    owner = await signUp({ email: "client-billing-settings-owner@test.local" });
    outsider = await signUp({ email: "client-billing-settings-outsider@test.local" });

    organizationId = await createOrganization(db, owner.id);
  });

  beforeEach(async () => {
    consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});

    clientId = await createClient(db, organizationId);
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  afterAll(async () => {
    await resetDb(db);
    await instance.close();
  });

  describe("create", () => {
    test("answers 401 without a session", async () => {
      const response = await create({ body: {} });

      expect(response.status).toBe(401);
    });

    test("creates settings without any value", async () => {
      const response = await create({ cookie: owner.cookie, body: {} });

      expect(response.status).toBe(201);

      const {
        setting: { paymentTermDays, vatRateId, bankRelationId, incomeAccountId },
      } = ApiSchema.ClientBillingSettings.CreateClientBillingSettingResponseSchema.parse(
        await response.json(),
      );

      expect({ paymentTermDays, vatRateId, bankRelationId, incomeAccountId }).toEqual({
        paymentTermDays: null,
        vatRateId: null,
        bankRelationId: null,
        incomeAccountId: null,
      });
    });

    test("creates settings with a payment term and an income account", async () => {
      const incomeAccountId = await leafAccountId(db, organizationId, AccountType.INCOME);

      const response = await create({
        cookie: owner.cookie,
        body: { paymentTermDays: 10, incomeAccountId },
      });

      expect(response.status).toBe(201);

      const { setting } =
        ApiSchema.ClientBillingSettings.CreateClientBillingSettingResponseSchema.parse(
          await response.json(),
        );

      expect(setting.paymentTermDays).toBe(10);
      expect(setting.incomeAccountId).toBe(incomeAccountId);
    });

    test("answers 422 with the reason for an account that is not an income account", async () => {
      const incomeAccountId = await leafAccountId(db, organizationId, AccountType.EXPENSE);

      const response = await create({ cookie: owner.cookie, body: { incomeAccountId } });

      expect(response.status).toBe(422);

      const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

      expect(code).toBe(ErrorCode.REJECTED);
      expect(error).toContain("is not an income account of the organization");
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    test("creates no settings for a user outside the organization", async () => {
      const response = await create({ cookie: outsider.cookie, body: {} });

      expect(response.status).toBe(500);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);

      const rows = await db
        .select()
        .from(clientBillingSettings)
        .where(eq(clientBillingSettings.clientId, clientId));

      expect(rows).toEqual([]);
    });
  });

  describe("list", () => {
    test("lists only the settings of the client", async () => {
      const settingId = await createClientBillingSettings(db, clientId);
      await createClientBillingSettings(db, await createClient(db, organizationId));

      const response = await request({
        path: `/billing/clients/${clientId}/billing-settings?${LIST_QUERY}`,
        method: "GET",
        cookie: owner.cookie,
      });

      expect(response.status).toBe(200);

      const { data } = ApiSchema.ClientBillingSettings.GetClientBillingSettingsResponseSchema.parse(
        await response.json(),
      );

      expect(data.map(({ id }) => id)).toEqual([settingId]);
    });

    test("lists no settings to a user outside the organization", async () => {
      await createClientBillingSettings(db, clientId);

      const response = await request({
        path: `/billing/clients/${clientId}/billing-settings?${LIST_QUERY}`,
        method: "GET",
        cookie: outsider.cookie,
      });

      expect(response.status).toBe(200);
      expect(
        ApiSchema.ClientBillingSettings.GetClientBillingSettingsResponseSchema.parse(
          await response.json(),
        ).data,
      ).toEqual([]);
    });
  });

  describe("get", () => {
    test("returns the settings", async () => {
      const settingId = await createClientBillingSettings(db, clientId);

      const response = await request({
        path: `/billing/client-billing-settings/${settingId}`,
        method: "GET",
        cookie: owner.cookie,
      });

      expect(response.status).toBe(200);
      expect(
        ApiSchema.ClientBillingSettings.GetClientBillingSettingResponseSchema.parse(
          await response.json(),
        ).setting?.id,
      ).toBe(settingId);
    });

    test("answers 404 to a user outside the organization", async () => {
      const settingId = await createClientBillingSettings(db, clientId);

      const response = await request({
        path: `/billing/client-billing-settings/${settingId}`,
        method: "GET",
        cookie: outsider.cookie,
      });

      expect(response.status).toBe(404);
    });
  });

  describe("update", () => {
    test("updates the settings and bumps their version", async () => {
      const settingId = await createClientBillingSettings(db, clientId);

      const response = await request({
        path: `/billing/client-billing-settings/${settingId}`,
        method: "PATCH",
        cookie: owner.cookie,
        body: { version: 1, paymentTermDays: 60 },
      });

      expect(response.status).toBe(200);

      const { setting } =
        ApiSchema.ClientBillingSettings.UpdateClientBillingSettingResponseSchema.parse(
          await response.json(),
        );

      expect(setting.paymentTermDays).toBe(60);
      expect(setting.version).toBe(2);
    });

    test("answers 409 for a stale version", async () => {
      const settingId = await createClientBillingSettings(db, clientId);

      const response = await request({
        path: `/billing/client-billing-settings/${settingId}`,
        method: "PATCH",
        cookie: owner.cookie,
        body: { version: 999, paymentTermDays: 60 },
      });

      expect(response.status).toBe(409);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    test("updates no settings for a user outside the organization", async () => {
      const settingId = await createClientBillingSettings(db, clientId);

      const response = await request({
        path: `/billing/client-billing-settings/${settingId}`,
        method: "PATCH",
        cookie: outsider.cookie,
        body: { version: 1, paymentTermDays: 60 },
      });

      expect(response.status).toBe(500);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(await paymentTerms(settingId)).toEqual([null]);
    });
  });

  describe("delete", () => {
    test("deletes the settings", async () => {
      const settingId = await createClientBillingSettings(db, clientId);

      const response = await request({
        path: `/billing/client-billing-settings/${settingId}`,
        method: "DELETE",
        cookie: owner.cookie,
      });

      expect(response.status).toBe(204);
      expect(await paymentTerms(settingId)).toEqual([]);
    });

    test("answers 404 to a user outside the organization", async () => {
      const settingId = await createClientBillingSettings(db, clientId);

      const response = await request({
        path: `/billing/client-billing-settings/${settingId}`,
        method: "DELETE",
        cookie: outsider.cookie,
      });

      expect(response.status).toBe(404);
      expect(await paymentTerms(settingId)).toEqual([null]);
    });
  });
});
