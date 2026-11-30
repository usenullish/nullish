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
import { ProfilesHandlers } from "../../../src/api/resources/_clients+profiles";
import {
  createClient,
  createOrganization,
  createProfile,
  leafAccountId,
  resetDb,
} from "../../../../engine/tests/_test-utils";
import { envAuthSecret, envAuthUrl } from "@usenullish/nullish-env";

const profiles = DbSchema.Billing.Profiles.ProfilesSchema;

const LIST_QUERY = "limit=100&offset=0&sort=createdAt&direction=asc";

describe("client billing profiles", () => {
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

    ProfilesHandlers.create({ app }).register();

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
    request({ path: `/billing/clients/${clientId}/profiles`, method: "POST", cookie, body });

  const profileNames = async (id: string): Promise<string[]> => {
    const rows = await db.select().from(profiles).where(eq(profiles.id, id));
    return rows.map(({ name }) => name);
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

    owner = await signUp({ email: "profiles-owner@test.local" });
    outsider = await signUp({ email: "profiles-outsider@test.local" });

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
      const response = await create({ body: { name: "Website" } });

      expect(response.status).toBe(401);
    });

    test("creates a profile with only a name", async () => {
      const response = await create({ cookie: owner.cookie, body: { name: "Website" } });

      expect(response.status).toBe(201);

      const { profile } = ApiSchema.Profiles.CreateProfileResponseSchema.parse(
        await response.json(),
      );

      expect(profile.name).toBe("Website");
      expect(profile.accountId).toBeNull();
      expect(profile.paymentTermDays).toBeNull();
      expect(profile.vatRateId).toBeNull();
      expect(profile.bankRelationId).toBeNull();
    });

    test("creates a profile with an income account and a payment term", async () => {
      const accountId = await leafAccountId(db, organizationId, AccountType.INCOME);

      const response = await create({
        cookie: owner.cookie,
        body: { name: "Website", accountId, paymentTermDays: 10 },
      });

      expect(response.status).toBe(201);

      const { profile } = ApiSchema.Profiles.CreateProfileResponseSchema.parse(
        await response.json(),
      );

      expect(profile.accountId).toBe(accountId);
      expect(profile.paymentTermDays).toBe(10);
    });

    test("answers 400 for a blank name", async () => {
      const response = await create({ cookie: owner.cookie, body: { name: "  " } });

      expect(response.status).toBe(400);
    });

    test("answers 422 with the reason for an account that is not an income account", async () => {
      const accountId = await leafAccountId(db, organizationId, AccountType.EXPENSE);

      const response = await create({
        cookie: owner.cookie,
        body: { name: "Website", accountId },
      });

      expect(response.status).toBe(422);

      const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

      expect(code).toBe(ErrorCode.REJECTED);
      expect(error).toContain("is not an income account of the organization");
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    test("creates no profile for a user outside the organization", async () => {
      const response = await create({ cookie: outsider.cookie, body: { name: "Intruder" } });

      expect(response.status).toBe(500);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);

      const rows = await db.select().from(profiles).where(eq(profiles.clientId, clientId));

      expect(rows).toEqual([]);
    });
  });

  describe("list", () => {
    test("lists only the profiles of the client", async () => {
      const profileId = await createProfile(db, clientId);
      await createProfile(db, await createClient(db, organizationId));

      const response = await request({
        path: `/billing/clients/${clientId}/profiles?${LIST_QUERY}`,
        method: "GET",
        cookie: owner.cookie,
      });

      expect(response.status).toBe(200);

      const { data: listed } = ApiSchema.Profiles.GetProfilesResponseSchema.parse(
        await response.json(),
      );

      expect(listed.map(({ id }) => id)).toEqual([profileId]);
    });

    test("lists no profile to a user outside the organization", async () => {
      await createProfile(db, clientId);

      const response = await request({
        path: `/billing/clients/${clientId}/profiles?${LIST_QUERY}`,
        method: "GET",
        cookie: outsider.cookie,
      });

      expect(response.status).toBe(200);
      expect(
        ApiSchema.Profiles.GetProfilesResponseSchema.parse(await response.json()).data,
      ).toEqual([]);
    });
  });

  describe("get", () => {
    test("returns the profile", async () => {
      const profileId = await createProfile(db, clientId);

      const response = await request({
        path: `/billing/profiles/${profileId}`,
        method: "GET",
        cookie: owner.cookie,
      });

      expect(response.status).toBe(200);
      expect(
        ApiSchema.Profiles.GetProfileResponseSchema.parse(await response.json()).profile?.id,
      ).toBe(profileId);
    });

    test("answers 404 to a user outside the organization", async () => {
      const profileId = await createProfile(db, clientId);

      const response = await request({
        path: `/billing/profiles/${profileId}`,
        method: "GET",
        cookie: outsider.cookie,
      });

      expect(response.status).toBe(404);
    });
  });

  describe("update", () => {
    test("updates the profile and bumps its version", async () => {
      const profileId = await createProfile(db, clientId);

      const response = await request({
        path: `/billing/profiles/${profileId}`,
        method: "PATCH",
        cookie: owner.cookie,
        body: { version: 1, name: "Maintenance" },
      });

      expect(response.status).toBe(200);

      const { profile } = ApiSchema.Profiles.UpdateProfileResponseSchema.parse(
        await response.json(),
      );

      expect(profile.name).toBe("Maintenance");
      expect(profile.version).toBe(2);
    });

    test("answers 409 for a stale version", async () => {
      const profileId = await createProfile(db, clientId);

      const response = await request({
        path: `/billing/profiles/${profileId}`,
        method: "PATCH",
        cookie: owner.cookie,
        body: { version: 999, name: "Maintenance" },
      });

      expect(response.status).toBe(409);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    test("updates no profile for a user outside the organization", async () => {
      const profileId = await createProfile(db, clientId);

      const response = await request({
        path: `/billing/profiles/${profileId}`,
        method: "PATCH",
        cookie: outsider.cookie,
        body: { version: 1, name: "Intruder" },
      });

      expect(response.status).toBe(500);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(await profileNames(profileId)).toEqual(["Test Profile"]);
    });
  });

  describe("delete", () => {
    test("deletes the profile", async () => {
      const profileId = await createProfile(db, clientId);

      const response = await request({
        path: `/billing/profiles/${profileId}`,
        method: "DELETE",
        cookie: owner.cookie,
      });

      expect(response.status).toBe(204);
      expect(await profileNames(profileId)).toEqual([]);
    });

    test("answers 404 to a user outside the organization", async () => {
      const profileId = await createProfile(db, clientId);

      const response = await request({
        path: `/billing/profiles/${profileId}`,
        method: "DELETE",
        cookie: outsider.cookie,
      });

      expect(response.status).toBe(404);
      expect(await profileNames(profileId)).toEqual(["Test Profile"]);
    });
  });
});
