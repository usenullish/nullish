import { afterAll, beforeAll, describe, expect, mock, spyOn, test } from "bun:test";
import { OpenAPIHono } from "@hono/zod-openapi";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { createAuth } from "@usenullish/nullish-auth/server";
import { ApiKeyAction, ApiKeyResource } from "@usenullish/nullish-schema/auth";
import { eq } from "drizzle-orm";
import {
  ApiSchema,
  CommonSchema,
  ErrorCode,
  INVITATION_ACCEPT_PATH,
  InvitationMailStatus,
} from "@usenullish/nullish-schema/server";
import type { StreamOrganizationEvents } from "@usenullish/nullish-schema/events";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import { MailType, type SendMail } from "@usenullish/nullish-schema/mail";
import { FsStorageProvider } from "@usenullish/nullish-storage/fs";
import {
  DbSchema,
  DefaultTemplateLanguage,
  MembershipRole,
  type PostgresDbInstance,
  UniqueConstraint,
} from "@usenullish/nullish-schema/db";
import { assertNonNullish, nonNullish, type Nullable } from "@usenullish/nullish-common";
import type { ApiEnv } from "../../../src/api/types/api";
import { loadDbMiddleware } from "../../../src/api/middlewares/db";
import { loadAuthMiddleware } from "../../../src/api/middlewares/auth";
import { loadCallerMiddleware } from "../../../src/api/middlewares/caller";
import { loadWorkersMiddleware } from "../../../src/api/middlewares/workers";
import { InvitationsCreateHandlers } from "../../../src/api/resources/_organizations+invitations+create";
import { DAILY_RATE_LIMITS } from "../../../src/api/middlewares/rate-limit";
import { createOrganization, resetDb, TEST_USER_ID } from "../../../../engine/tests/_test-utils";
import { envAuthSecret, envAppUrl, envAuthUrl } from "@usenullish/nullish-env";

const memberships = DbSchema.Core.Memberships.MembershipsSchema;
const invitations = DbSchema.Core.Invitations.InvitationsSchema;

describe("create invitation limit", () => {
  const createApp = () => {
    const app = new OpenAPIHono<ApiEnv>();

    app.use("*", async (context, next) => {
      context.set("caller", {
        type: "user",
        userId: TEST_USER_ID,
      } as ApiEnv["Variables"]["caller"]);
      await next();
    });

    const resource = InvitationsCreateHandlers.create({ app });
    resource.useCustomMiddleware();
    resource.register();

    app.get("/organizations/:parentId/invitations", (context) => context.text("listed"));

    return app;
  };

  const inviteTimes = async ({
    app,
    times,
  }: {
    app: ReturnType<typeof createApp>;
    times: number;
  }): Promise<number[]> => {
    const statuses: number[] = [];

    for (const _ of Array.from({ length: times })) {
      const { status } = await app.request(`/organizations/${crypto.randomUUID()}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "not-an-email", role: MembershipRole.ACCOUNTANT }),
      });
      statuses.push(status);
    }

    return statuses;
  };

  test("answers 429 above the daily limit, whatever the organization", async () => {
    const statuses = await inviteTimes({
      app: createApp(),
      times: DAILY_RATE_LIMITS.invitationsCreate + 1,
    });

    expect(statuses).toEqual([
      ...Array.from({ length: DAILY_RATE_LIMITS.invitationsCreate }, () => 400),
      429,
    ]);
  });

  test("does not limit listing the invitations", async () => {
    const app = createApp();
    await inviteTimes({ app, times: DAILY_RATE_LIMITS.invitationsCreate + 1 });

    const response = await app.request(`/organizations/${crypto.randomUUID()}/invitations`);

    expect(response.status).toBe(200);
  });
});

describe("create invitation", () => {
  let instance: DbInstance;
  let db: PostgresDbInstance;
  let auth: ReturnType<typeof createAuth>;

  let admin: { id: string; cookie: string };
  let accountant: { id: string; cookie: string };
  let outsider: { id: string; cookie: string };
  let organizationId: string;

  const signUp = async ({ email }: { email: string }): Promise<{ id: string; cookie: string }> => {
    const { headers, response } = await auth.api.signUpEmail({
      body: { email, password: "password-1234", name: email },
      returnHeaders: true,
    });

    const [sessionCookie] = (headers.get("set-cookie") ?? "").split(";");
    assertNonNullish(sessionCookie);

    return { id: response.user.id, cookie: sessionCookie };
  };

  const invite = async ({
    cookie,
    authorization,
    email,
    role = MembershipRole.ACCOUNTANT,
    language,
    mail = null,
  }: {
    cookie?: string;
    authorization?: string;
    email: string;
    role?: MembershipRole.ADMIN | MembershipRole.ACCOUNTANT | MembershipRole.REVIEWER;
    language?: string;
    mail?: Nullable<SendMail>;
  }): Promise<Response> => {
    const app = new OpenAPIHono<ApiEnv>();

    app.use("*", loadDbMiddleware({ db: instance }));
    app.use("*", loadAuthMiddleware({ db: instance, mail: null }));
    app.use("*", loadCallerMiddleware());
    app.use(
      "*",
      loadWorkersMiddleware({
        jobs: {} as TriggerJobs,
        storage: FsStorageProvider.create(),
        mail,
        payments: null,
        events: { organizations: {} as StreamOrganizationEvents },
      }),
    );

    InvitationsCreateHandlers.create({ app }).register();

    return await app.request(`/organizations/${organizationId}/invitations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(nonNullish(cookie) && { Cookie: cookie }),
        ...(nonNullish(authorization) && { Authorization: authorization }),
      },
      body: JSON.stringify({ email, role, language }),
    });
  };

  const parseCreated = async (response: Response) =>
    ApiSchema.InvitationsCreate.CreateInvitationResponseSchema.parse(await response.json());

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

    admin = await signUp({ email: "invitations-admin@test.local" });
    accountant = await signUp({ email: "invitations-accountant@test.local" });
    outsider = await signUp({ email: "invitations-outsider@test.local" });

    organizationId = await createOrganization(db, admin.id);

    await db
      .insert(memberships)
      .values({ organizationId, userId: accountant.id, role: MembershipRole.ACCOUNTANT });
  });

  afterAll(async () => {
    await resetDb(db);
    await instance.close();
  });

  test("answers 401 without a session", async () => {
    const response = await invite({ email: "anonymous@test.local" });

    expect(response.status).toBe(401);
  });

  test("answers 401 to a key of the admin with the api read and write permissions", async () => {
    const { key } = await auth.api.createApiKey({
      body: {
        userId: admin.id,
        name: "Invitations",
        permissions: { [ApiKeyResource.API]: [ApiKeyAction.READ, ApiKeyAction.WRITE] },
      },
    });

    const response = await invite({ authorization: `Bearer ${key}`, email: "bykey@test.local" });

    expect(response.status).toBe(401);
    expect(await db.$count(invitations, eq(invitations.email, "bykey@test.local"))).toBe(0);
  });

  test("creates the invitation and returns it with its token to the admin", async () => {
    const response = await invite({
      cookie: admin.cookie,
      email: "created@test.local",
      role: MembershipRole.ADMIN,
    });

    expect(response.status).toBe(201);

    const { invitation, token } = await parseCreated(response);

    expect(invitation.organizationId).toBe(organizationId);
    expect(invitation.email).toBe("created@test.local");
    expect(invitation.role).toBe(MembershipRole.ADMIN);
    expect(invitation.expiresAt).toBeInstanceOf(Date);
    expect(invitation).not.toHaveProperty("tokenHash");
    expect(token.length).toBeGreaterThan(0);
  });

  test("returns the link to accept the invitation and no mail status without a mail provider", async () => {
    const response = await invite({ cookie: admin.cookie, email: "no-mail@test.local" });

    const { token, link, mail } = await parseCreated(response);

    expect(link).toBe(`${envAppUrl()}${INVITATION_ACCEPT_PATH}#${token}`);
    expect(mail).toBeNull();
  });

  test("sends the invitation email with a mail provider", async () => {
    const send = mock(async () => {});

    const response = await invite({
      cookie: admin.cookie,
      email: "mailed@test.local",
      language: DefaultTemplateLanguage.FR,
      mail: { send },
    });

    const { link, mail } = await parseCreated(response);

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: MailType.INVITATION,
        to: "mailed@test.local",
        lang: DefaultTemplateLanguage.FR,
        url: link,
        invitedBy: expect.objectContaining({
          name: "invitations-admin@test.local",
          email: "invitations-admin@test.local",
        }),
      }),
    );
    expect(mail).toBe(InvitationMailStatus.SENT);
  });

  test("answers 400 to an invalid email", async () => {
    const response = await invite({ cookie: admin.cookie, email: "not-an-email" });

    expect(response.status).toBe(400);
  });

  test("sends the invitation email in English without language", async () => {
    const send = mock(async () => {});

    await invite({ cookie: admin.cookie, email: "english@test.local", mail: { send } });

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ lang: DefaultTemplateLanguage.EN }),
    );
  });

  test.each(["", "es", "EN"])("answers 400 to the language %p", async (language) => {
    const response = await invite({ cookie: admin.cookie, email: "language@test.local", language });

    expect(response.status).toBe(400);
  });

  test("answers 422 to an email already invited", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});

    try {
      await invite({ cookie: admin.cookie, email: "twice@test.local" });

      const response = await invite({ cookie: admin.cookie, email: "Twice@test.local" });

      expect(response.status).toBe(422);
      const error = CommonSchema.Error.ErrorSchema.parse(await response.json());
      expect(error.code).toBe(ErrorCode.REJECTED);
      expect(error.constraint).toBe(UniqueConstraint.INVITATIONS_ORG_EMAIL_UIDX);
      expect(consoleError).toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  test("answers 500 to a member who is not an admin", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});

    try {
      const response = await invite({
        cookie: accountant.cookie,
        email: "byaccountant@test.local",
      });

      expect(response.status).toBe(500);
      expect(consoleError).toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  test("answers 500 to a user outside the organization", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});

    try {
      const response = await invite({ cookie: outsider.cookie, email: "byoutsider@test.local" });

      expect(response.status).toBe(500);
      expect(consoleError).toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });
});
