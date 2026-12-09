import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { OpenAPIHono } from "@hono/zod-openapi";
import { join } from "node:path";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { createAuth } from "@usenullish/nullish-auth/server";
import {
  ApiSchema,
  BANK_STATEMENT_FILE_MAX_SIZE,
  CommonSchema,
  ErrorCode,
} from "@usenullish/nullish-schema/server";
import type { PostgresDbInstance } from "@usenullish/nullish-schema/db";
import { assertNonNullish, nonNullish } from "@usenullish/nullish-common";
import type { ApiEnv } from "../../../src/api/types/api";
import { RATE_LIMITS } from "../../../src/api/middlewares/rate-limit";
import { loadDbMiddleware } from "../../../src/api/middlewares/db";
import { loadAuthMiddleware } from "../../../src/api/middlewares/auth";
import { loadCallerMiddleware } from "../../../src/api/middlewares/caller";
import { BankRelationsStatementsPreviewHandlers } from "../../../src/api/resources/_bank-relations+statements+preview";
import {
  createBankRelation,
  createOrganization,
  resetDb,
} from "../../../../engine/tests/_test-utils";
import { envAuthSecret, envAuthUrl } from "@usenullish/nullish-env";

const UBS_IBAN = "CH710023023099999999R";

describe("bank-relations statements preview", () => {
  let instance: DbInstance;
  let db: PostgresDbInstance;
  let auth: ReturnType<typeof createAuth>;

  let cookie: string;
  let bankRelationId: string;
  let sample: Blob;

  const signUp = async ({ email }: { email: string }): Promise<{ id: string; cookie: string }> => {
    const { headers, response } = await auth.api.signUpEmail({
      body: { email, password: "password-1234", name: email },
      returnHeaders: true,
    });

    const [sessionCookie] = (headers.get("set-cookie") ?? "").split(";");
    assertNonNullish(sessionCookie);

    return { id: response.user.id, cookie: sessionCookie };
  };

  const createApp = (): OpenAPIHono<ApiEnv> => {
    const app = new OpenAPIHono<ApiEnv>();

    app.use("*", loadDbMiddleware({ db: instance }));
    app.use("*", loadAuthMiddleware({ db: instance, mail: null }));
    app.use("*", loadCallerMiddleware());

    const resource = BankRelationsStatementsPreviewHandlers.create({ app });
    resource.useCustomMiddleware();
    resource.register();

    return app;
  };

  const preview = async ({
    file,
    accountId = bankRelationId,
    cookie: sessionCookie,
    app = createApp(),
  }: {
    file: Blob;
    accountId?: string;
    cookie?: string;
    app?: OpenAPIHono<ApiEnv>;
  }): Promise<Response> => {
    const body = new FormData();
    body.append("file", file, "statement.xml");

    return await app.request(`/banking/relations/${accountId}/statements/preview`, {
      method: "POST",
      headers: { ...(nonNullish(sessionCookie) && { Cookie: sessionCookie }) },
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

    const user = await signUp({ email: "bank-statements-preview@test.local" });
    cookie = user.cookie;

    const organizationId = await createOrganization(db, user.id);
    bankRelationId = await createBankRelation(db, organizationId, { iban: UBS_IBAN });

    sample = Bun.file(join(import.meta.dir, "../../../../engine/fixtures/ubs-camt-053.xml"));
  });

  afterAll(async () => {
    await resetDb(db);
    await instance.close();
  });

  test("answers 401 without a session", async () => {
    const response = await preview({ file: sample });

    expect(response.status).toBe(401);
  });

  test("previews the statements of the file", async () => {
    const response = await preview({ file: sample, cookie });

    expect(response.status).toBe(200);

    const { statements } =
      ApiSchema.BankRelationsStatementsPreview.PreviewStatementsResponseSchema.parse(
        await response.json(),
      );

    expect(statements).toHaveLength(1);
    expect(statements[0]).toMatchObject({
      bankStatementId: "A59CD36X62RSZ66A",
      openingBalance: -13199522360n,
      closingBalance: -13199522227n,
      type: "new",
      movements: { counts: { new: 15, existing: 0 } },
    });
  });

  test("imports nothing", async () => {
    const response = await preview({ file: sample, cookie });

    const { statements } =
      ApiSchema.BankRelationsStatementsPreview.PreviewStatementsResponseSchema.parse(
        await response.json(),
      );

    expect(statements[0]).toMatchObject({
      type: "new",
      movements: { counts: { new: 15, existing: 0 } },
    });
  });

  test("answers 413 to a file larger than the limit", async () => {
    const response = await preview({
      file: new Blob([new Uint8Array(BANK_STATEMENT_FILE_MAX_SIZE + 1)]),
      cookie,
    });

    expect(response.status).toBe(413);
    expect(CommonSchema.Error.ErrorSchema.parse(await response.json()).code).toBe(
      ErrorCode.LIMITED,
    );
  });

  test("limits the requests", async () => {
    const app = createApp();
    const statuses: number[] = [];

    for (const _ of Array.from({ length: RATE_LIMITS.statementsPreview + 1 })) {
      statuses.push((await preview({ file: sample, cookie, app })).status);
    }

    expect(
      statuses.slice(0, RATE_LIMITS.statementsPreview).every((status) => status === 200),
    ).toBeTrue();
    expect(statuses.at(-1)).toBe(429);
  });
});
