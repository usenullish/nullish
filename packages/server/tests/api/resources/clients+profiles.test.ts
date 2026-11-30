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
import { type Api, ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import {
  AccountType,
  DbSchema,
  type PostgresDbInstance,
  SystemAccountPurpose,
} from "@usenullish/nullish-schema/db";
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

type CreatedProfile = Api["Profiles"]["Client"]["CreateProfileResponse"]["profile"];

describe("client billing profiles", () => {
  let instance: DbInstance;
  let db: PostgresDbInstance;
  let auth: ReturnType<typeof createAuth>;

  let owner: { id: string; cookie: string };
  let outsider: { id: string; cookie: string };
  let organizationId: string;
  let clientId: string;
  let incomeAccountId: string;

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

  const update = ({
    id,
    cookie,
    body,
  }: {
    id: string;
    cookie: string;
    body: unknown;
  }): Promise<Response> =>
    request({ path: `/billing/profiles/${id}`, method: "PATCH", cookie, body });

  const nameOnlyBody = (name: string) => ({ profile: { name }, settings: null, accounts: [] });

  const fullBody = () => ({
    profile: { name: "Standard" },
    settings: { paymentTermDays: 10 },
    accounts: [{ accountId: incomeAccountId, purpose: SystemAccountPurpose.DEFAULT_INCOME }],
  });

  const createFullProfile = async (): Promise<CreatedProfile> => {
    const response = await create({ cookie: owner.cookie, body: fullBody() });

    const { profile } = ApiSchema.Profiles.CreateProfileResponseSchema.parse(await response.json());

    return profile;
  };

  const updateBody = ({ profile, settings, accounts }: CreatedProfile) => {
    assertNonNullish(settings);

    return {
      profile: { version: profile.version, name: profile.name },
      settings: {
        id: settings.id,
        version: settings.version,
        paymentTermDays: settings.paymentTermDays,
      },
      accounts: accounts.map(({ id, version, accountId, purpose }) => ({
        id,
        version,
        accountId,
        purpose,
      })),
    };
  };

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
    incomeAccountId = await leafAccountId(db, organizationId, AccountType.INCOME);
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
      const response = await create({ body: nameOnlyBody("Standard") });

      expect(response.status).toBe(401);
    });

    test("creates a profile with only a name", async () => {
      const response = await create({ cookie: owner.cookie, body: nameOnlyBody("Standard") });

      expect(response.status).toBe(201);

      const {
        profile: { profile, settings, accounts },
      } = ApiSchema.Profiles.CreateProfileResponseSchema.parse(await response.json());

      expect(profile.name).toBe("Standard");
      expect(settings).toBeNull();
      expect(accounts).toEqual([]);
    });

    test("creates a profile with settings and a default income account", async () => {
      const response = await create({ cookie: owner.cookie, body: fullBody() });

      expect(response.status).toBe(201);

      const {
        profile: { settings, accounts },
      } = ApiSchema.Profiles.CreateProfileResponseSchema.parse(await response.json());

      expect(settings?.paymentTermDays).toBe(10);
      expect(settings?.vatRateId).toBeNull();
      expect(settings?.bankRelationId).toBeNull();
      expect(accounts.map(({ accountId }) => accountId)).toEqual([incomeAccountId]);
    });

    test.each([
      { title: "a blank name", body: () => nameOnlyBody("  ") },
      { title: "missing settings", body: () => ({ profile: { name: "A" }, accounts: [] }) },
      { title: "missing accounts", body: () => ({ profile: { name: "A" }, settings: null }) },
      {
        title: "a purpose a profile cannot override",
        body: () => ({
          ...nameOnlyBody("A"),
          accounts: [{ accountId: incomeAccountId, purpose: SystemAccountPurpose.DEBTOR }],
        }),
      },
    ])("answers 400 for $title", async ({ body }) => {
      const response = await create({ cookie: owner.cookie, body: body() });

      expect(response.status).toBe(400);
    });

    test("answers 422 with the reason for an account that is not an income account", async () => {
      const accountId = await leafAccountId(db, organizationId, AccountType.EXPENSE);

      const response = await create({
        cookie: owner.cookie,
        body: {
          ...fullBody(),
          accounts: [{ accountId, purpose: SystemAccountPurpose.DEFAULT_INCOME }],
        },
      });

      expect(response.status).toBe(422);

      const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

      expect(code).toBe(ErrorCode.REJECTED);
      expect(error).toContain("is not an income account");
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    test("creates no profile for a user outside the organization", async () => {
      const response = await create({ cookie: outsider.cookie, body: nameOnlyBody("Intruder") });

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

      expect(listed.map(({ profile: { id } }) => id)).toEqual([profileId]);
    });

    test("lists the profiles with their settings and accounts", async () => {
      const created = await createFullProfile();

      const response = await request({
        path: `/billing/clients/${clientId}/profiles?${LIST_QUERY}`,
        method: "GET",
        cookie: owner.cookie,
      });

      expect(
        ApiSchema.Profiles.GetProfilesResponseSchema.parse(await response.json()).data,
      ).toEqual([created]);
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
    test("returns the profile with its settings and accounts", async () => {
      const created = await createFullProfile();

      const response = await request({
        path: `/billing/profiles/${created.profile.id}`,
        method: "GET",
        cookie: owner.cookie,
      });

      expect(response.status).toBe(200);
      expect(
        ApiSchema.Profiles.GetProfileResponseSchema.parse(await response.json()).profile,
      ).toEqual(created);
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
    test("updates the profile, its settings and its accounts", async () => {
      const created = await createFullProfile();
      const body = updateBody(created);

      const response = await update({
        id: created.profile.id,
        cookie: owner.cookie,
        body: {
          ...body,
          profile: { ...body.profile, name: "60 days" },
          settings: { ...body.settings, paymentTermDays: 60 },
        },
      });

      expect(response.status).toBe(200);

      const {
        profile: { profile, settings, accounts },
      } = ApiSchema.Profiles.UpdateProfileResponseSchema.parse(await response.json());

      expect(profile.name).toBe("60 days");
      expect(profile.version).toBe(2);
      expect(settings?.id).toBe(created.settings?.id);
      expect(settings?.paymentTermDays).toBe(60);
      expect(settings?.version).toBe(2);
      expect(accounts.map(({ id }) => id)).toEqual(created.accounts.map(({ id }) => id));
    });

    test("adds settings and an account without an ID", async () => {
      const profileId = await createProfile(db, clientId);

      const response = await update({
        id: profileId,
        cookie: owner.cookie,
        body: { ...fullBody(), profile: { version: 1 } },
      });

      expect(response.status).toBe(200);

      const {
        profile: { settings, accounts },
      } = ApiSchema.Profiles.UpdateProfileResponseSchema.parse(await response.json());

      expect(settings?.paymentTermDays).toBe(10);
      expect(accounts.map(({ accountId }) => accountId)).toEqual([incomeAccountId]);
    });

    test("removes the settings and the accounts left out", async () => {
      const created = await createFullProfile();

      const response = await update({
        id: created.profile.id,
        cookie: owner.cookie,
        body: { profile: { version: created.profile.version }, settings: null, accounts: [] },
      });

      expect(response.status).toBe(200);

      const {
        profile: { settings, accounts },
      } = ApiSchema.Profiles.UpdateProfileResponseSchema.parse(await response.json());

      expect(settings).toBeNull();
      expect(accounts).toEqual([]);
    });

    test("answers 409 for a stale version of the profile", async () => {
      const profileId = await createProfile(db, clientId);

      const response = await update({
        id: profileId,
        cookie: owner.cookie,
        body: { profile: { version: 999, name: "60 days" }, settings: null, accounts: [] },
      });

      expect(response.status).toBe(409);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    test("answers 409 for a stale version of the settings and changes nothing", async () => {
      const created = await createFullProfile();
      const body = updateBody(created);

      const response = await update({
        id: created.profile.id,
        cookie: owner.cookie,
        body: {
          ...body,
          profile: { ...body.profile, name: "60 days" },
          settings: { ...body.settings, version: 999 },
        },
      });

      expect(response.status).toBe(409);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(await profileNames(created.profile.id)).toEqual(["Standard"]);
    });

    test("answers 409 for a stale version of an account and changes nothing", async () => {
      const created = await createFullProfile();
      const body = updateBody(created);

      const response = await update({
        id: created.profile.id,
        cookie: owner.cookie,
        body: {
          ...body,
          profile: { ...body.profile, name: "60 days" },
          accounts: body.accounts.map((account) => ({ ...account, version: 999 })),
        },
      });

      expect(response.status).toBe(409);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(await profileNames(created.profile.id)).toEqual(["Standard"]);
    });

    test("updates no profile for a user outside the organization", async () => {
      const profileId = await createProfile(db, clientId);

      const response = await update({
        id: profileId,
        cookie: outsider.cookie,
        body: { profile: { version: 1, name: "Intruder" }, settings: null, accounts: [] },
      });

      expect(response.status).toBe(500);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(await profileNames(profileId)).toEqual(["Test Profile"]);
    });
  });

  describe("delete", () => {
    test("deletes the profile", async () => {
      const { profile } = await createFullProfile();

      const response = await request({
        path: `/billing/profiles/${profile.id}`,
        method: "DELETE",
        cookie: owner.cookie,
      });

      expect(response.status).toBe(204);
      expect(await profileNames(profile.id)).toEqual([]);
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
