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
import { eq } from "drizzle-orm";
import type * as z from "zod";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { createAuth } from "@usenullish/nullish-auth/server";
import { STREAM_ID_HEADER } from "@usenullish/nullish-schema/server";
import { OpenInvoiceService } from "@usenullish/nullish-engine/billing";
import { CreateJournalService } from "@usenullish/nullish-engine/ledger";
import {
  AccountType,
  DbSchema,
  EXCHANGE_RATE_ONE,
  MembershipRole,
  type PostgresDbInstance,
} from "@usenullish/nullish-schema/db";
import type { StreamOrganizationEvents } from "@usenullish/nullish-schema/events";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import { assertNonNullish, nonNullish, type Option } from "@usenullish/nullish-common";
import { envAuthSecret, envAuthUrl } from "@usenullish/nullish-env";
import type { Storage } from "@usenullish/nullish-storage";
import type { ApiEnv } from "../../../src/api/types/api";
import type { App } from "../../../src/api/types/app";
import { loadDbMiddleware } from "../../../src/api/middlewares/db";
import { loadAuthMiddleware } from "../../../src/api/middlewares/auth";
import { loadCallerMiddleware } from "../../../src/api/middlewares/caller";
import { loadWorkersMiddleware } from "../../../src/api/middlewares/workers";
import type { ResourceClass } from "../../../src/api/resources/_factories/resource";
import {
  changesDuring,
  createClient,
  createDraftInvoice,
  createLine,
  createOrganization,
  insertEmployment,
  leafAccountId,
  resetDb,
} from "../../../../engine/tests/_test-utils";

export { insertEmployment };

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const workingSchedules = DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema;
const invoices = DbSchema.Billing.Invoices.InvoicesSchema;
const memberships = DbSchema.Core.Memberships.MembershipsSchema;

type Json = Record<string, unknown>;

export interface TestUser {
  id: string;
  cookie: string;
}

interface TestWorkers {
  jobs: TriggerJobs;
  storage: Storage;
}

interface RequestArgs {
  path: string;
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  user?: TestUser;
  body?: unknown;
  streamId?: string;
  app?: App;
}

export class ResourceTest {
  readonly #resource: ResourceClass;
  readonly #workers: Option<TestWorkers>;

  #instance: Option<DbInstance>;
  #owner: Option<TestUser>;
  #outsider: Option<TestUser>;
  #organizationId: Option<string>;
  #consoleError: Option<Mock<typeof console.error>>;

  private constructor({ resource, workers }: { resource: ResourceClass; workers?: TestWorkers }) {
    this.#resource = resource;
    this.#workers = workers;
  }

  static init(args: { resource: ResourceClass; workers?: TestWorkers }): ResourceTest {
    const resourceTest = new this(args);

    beforeAll(async () => await resourceTest.#open());
    beforeEach(async () => await resourceTest.#prepare());
    afterEach(() => resourceTest.#restore());
    afterAll(async () => await resourceTest.#close());

    return resourceTest;
  }

  get db(): PostgresDbInstance {
    assertNonNullish(this.#instance);
    return this.#instance.connection;
  }

  get owner(): TestUser {
    assertNonNullish(this.#owner);
    return this.#owner;
  }

  get outsider(): TestUser {
    assertNonNullish(this.#outsider);
    return this.#outsider;
  }

  get organizationId(): string {
    assertNonNullish(this.#organizationId);
    return this.#organizationId;
  }

  get consoleError(): Mock<typeof console.error> {
    assertNonNullish(this.#consoleError);
    return this.#consoleError;
  }

  createApp = (): App => {
    assertNonNullish(this.#instance);

    const app = new OpenAPIHono<ApiEnv>();

    app.use("*", loadDbMiddleware({ db: this.#instance }));
    app.use("*", loadAuthMiddleware({ db: this.#instance, mail: null }));
    app.use("*", loadCallerMiddleware());

    if (nonNullish(this.#workers)) {
      app.use(
        "*",
        loadWorkersMiddleware({
          ...this.#workers,
          mail: null,
          payments: null,
          events: { organizations: {} as StreamOrganizationEvents },
        }),
      );
    }

    const resource = this.#resource.create({ app });
    resource.useCustomMiddleware();
    resource.register();

    return app;
  };

  request = async ({
    path,
    method = "GET",
    user,
    body,
    streamId,
    app = this.createApp(),
  }: RequestArgs): Promise<Response> =>
    await app.request(path, {
      method,
      headers: {
        ...(nonNullish(user) && { Cookie: user.cookie }),
        ...(nonNullish(body) && { "Content-Type": "application/json" }),
        ...(nonNullish(streamId) && { [STREAM_ID_HEADER]: streamId }),
      },
      ...(nonNullish(body) && { body: JSON.stringify(body) }),
    });

  async #open(): Promise<void> {
    const opened = await openDb();

    if (opened.status === "error") {
      throw opened.err;
    }

    this.#instance = opened.result;

    await resetDb(this.db);

    this.#owner = await this.#signUp({ email: "owner@test.local" });
    this.#outsider = await this.#signUp({ email: "outsider@test.local" });
  }

  async #prepare(): Promise<void> {
    this.#consoleError = spyOn(console, "error").mockImplementation(() => {});

    this.#organizationId = await createOrganization(this.db, this.owner.id);
  }

  #restore(): void {
    this.consoleError.mockRestore();
  }

  async #close(): Promise<void> {
    await resetDb(this.db);

    assertNonNullish(this.#instance);
    await this.#instance.close();
  }

  async #signUp({ email }: { email: string }): Promise<TestUser> {
    const auth = createAuth({
      db: this.db,
      env: {
        signUp: true,
        emailAndPassword: { autoSignIn: true },
        baseURL: envAuthUrl(),
        secret: envAuthSecret(),
      },
    });

    const { headers, response } = await auth.api.signUpEmail({
      body: { email, password: "password-1234", name: email },
      returnHeaders: true,
    });

    const [cookie] = (headers.get("set-cookie") ?? "").split(";");
    assertNonNullish(cookie);

    return { id: response.user.id, cookie };
  }
}

const LIST_QUERY = "limit=1000&offset=0&sort=createdAt&direction=asc";

interface ListResourceArgs {
  context: ResourceTest;
  schema: z.ZodType;
  childPath: (parentId: string) => string;
  parent?: () => Promise<string>;
  seed: (parentId: string) => Promise<string>;
  idOf?: (item: Json) => unknown;
}

interface ItemResourceArgs {
  context: ResourceTest;
  schema: z.ZodType;
  rootPath: string;
  resourceKey: string;
  parent?: () => Promise<string>;
  seed: (parentId: string) => Promise<string>;
  idOf?: (item: Json) => unknown;
}

const idOfRecord = ({ id }: Json): unknown => id;

const idOfParent = async ({
  context,
  parent,
}: Pick<ListResourceArgs, "context" | "parent">): Promise<string> =>
  nonNullish(parent) ? await parent() : context.organizationId;

const parseJson = async ({
  response,
  schema,
}: {
  response: Response;
  schema: z.ZodType;
}): Promise<Json> => {
  const json = (await response.json()) as Json;
  schema.parse(json);
  return json;
};

const listIds = async ({
  context,
  schema,
  childPath,
  parentId,
  user,
  idOf = idOfRecord,
}: Pick<ListResourceArgs, "context" | "schema" | "childPath" | "idOf"> & {
  parentId: string;
  user: TestUser;
}): Promise<unknown[]> => {
  const response = await context.request({ path: `${childPath(parentId)}?${LIST_QUERY}`, user });

  expect(response.status).toBe(200);

  const { data } = (await parseJson({ response, schema })) as { data: Json[] };

  return data.map(idOf);
};

const readItem = async ({
  context,
  schema,
  rootPath,
  resourceKey,
  id,
}: Pick<ItemResourceArgs, "context" | "schema" | "rootPath" | "resourceKey"> & {
  id: string;
}): Promise<Json> => {
  const response = await context.request({ path: `${rootPath}/${id}`, user: context.owner });

  expect(response.status).toBe(200);

  return (await parseJson({ response, schema }))[resourceKey] as Json;
};

export const testList = ({ context, schema, childPath, parent, seed, idOf }: ListResourceArgs) =>
  describe("list", () => {
    test("answers 401 without a session", async () => {
      const parentId = await idOfParent({ context, parent });

      const response = await context.request({ path: `${childPath(parentId)}?${LIST_QUERY}` });

      expect(response.status).toBe(401);
    });

    test("lists the items of the parent", async () => {
      const parentId = await idOfParent({ context, parent });
      const id = await seed(parentId);

      const ids = await listIds({
        context,
        schema,
        childPath,
        parentId,
        idOf,
        user: context.owner,
      });

      expect(ids).toContain(id);
    });

    test("lists nothing to a user outside the organization", async () => {
      const parentId = await idOfParent({ context, parent });
      await seed(parentId);

      const ids = await listIds({
        context,
        schema,
        childPath,
        parentId,
        idOf,
        user: context.outsider,
      });

      expect(ids).toEqual([]);
    });

    test("answers 400 without a list query", async () => {
      const parentId = await idOfParent({ context, parent });

      const response = await context.request({ path: childPath(parentId), user: context.owner });

      expect(response.status).toBe(400);
    });

    test("answers 400 for an invalid parent id", async () => {
      const response = await context.request({
        path: `${childPath("not-a-uuid")}?${LIST_QUERY}`,
        user: context.owner,
      });

      expect(response.status).toBe(400);
    });
  });

export const testGet = ({
  context,
  schema,
  rootPath,
  resourceKey,
  parent,
  seed,
  idOf = idOfRecord,
}: ItemResourceArgs) =>
  describe("get", () => {
    test("answers 401 without a session", async () => {
      const id = await seed(await idOfParent({ context, parent }));

      const response = await context.request({ path: `${rootPath}/${id}` });

      expect(response.status).toBe(401);
    });

    test("returns the item", async () => {
      const id = await seed(await idOfParent({ context, parent }));

      const item = await readItem({ context, schema, rootPath, resourceKey, id });

      expect(idOf(item)).toBe(id);
    });

    test("answers 404 to a user outside the organization", async () => {
      const id = await seed(await idOfParent({ context, parent }));

      const response = await context.request({
        path: `${rootPath}/${id}`,
        user: context.outsider,
      });

      expect(response.status).toBe(404);
    });

    test("answers 404 for an item that does not exist", async () => {
      const response = await context.request({
        path: `${rootPath}/${crypto.randomUUID()}`,
        user: context.owner,
      });

      expect(response.status).toBe(404);
    });

    test("answers 400 for an invalid id", async () => {
      const response = await context.request({
        path: `${rootPath}/not-a-uuid`,
        user: context.owner,
      });

      expect(response.status).toBe(400);
    });
  });

export const testCreate = ({
  context,
  schemas,
  childPath,
  resourceKey,
  parent,
  values: valuesOf,
  invalid,
}: Pick<ListResourceArgs, "context" | "childPath" | "parent"> & {
  schemas: { list: z.ZodType; item: z.ZodType };
  resourceKey: string;
  values: (parentId: string) => Promise<Json>;
  invalid: Json;
}) =>
  describe("create", () => {
    test("answers 401 without a session", async () => {
      const parentId = await idOfParent({ context, parent });

      const response = await context.request({
        path: childPath(parentId),
        method: "POST",
        body: await valuesOf(parentId),
      });

      expect(response.status).toBe(401);
    });

    test("creates the item", async () => {
      const parentId = await idOfParent({ context, parent });
      const values = await valuesOf(parentId);

      const response = await context.request({
        path: childPath(parentId),
        method: "POST",
        user: context.owner,
        body: values,
      });

      expect(response.status).toBe(201);

      const { [resourceKey]: item } = await parseJson({ response, schema: schemas.item });

      expect(item).toMatchObject(values);

      const ids = await listIds({
        context,
        schema: schemas.list,
        childPath,
        parentId,
        user: context.owner,
      });

      expect(ids).toContain(idOfRecord(item as Json));
    });

    test("answers 400 for invalid values", async () => {
      const parentId = await idOfParent({ context, parent });
      const values = await valuesOf(parentId);

      const response = await context.request({
        path: childPath(parentId),
        method: "POST",
        user: context.owner,
        body: { ...values, ...invalid },
      });

      expect(response.status).toBe(400);
    });

    test("creates nothing for a user outside the organization", async () => {
      const parentId = await idOfParent({ context, parent });
      const values = await valuesOf(parentId);

      const list = { context, schema: schemas.list, childPath, parentId, user: context.owner };
      const before = await listIds(list);

      const response = await context.request({
        path: childPath(parentId),
        method: "POST",
        user: context.outsider,
        body: values,
      });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect((await listIds(list)).toSorted()).toEqual(before.toSorted());
    });
  });

export const testUpdate = ({
  context,
  schema,
  rootPath,
  resourceKey,
  parent,
  seed,
  values: valuesOf,
}: ItemResourceArgs & { values: (parentId: string) => Promise<Json> }) =>
  describe("update", () => {
    const readVersion = async (id: string): Promise<number> => {
      const { version } = await readItem({ context, schema, rootPath, resourceKey, id });
      return version as number;
    };

    test("answers 401 without a session", async () => {
      const parentId = await idOfParent({ context, parent });
      const id = await seed(parentId);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        body: { version: await readVersion(id), ...(await valuesOf(parentId)) },
      });

      expect(response.status).toBe(401);
    });

    test("updates the item and bumps its version", async () => {
      const parentId = await idOfParent({ context, parent });
      const id = await seed(parentId);
      const version = await readVersion(id);
      const values = await valuesOf(parentId);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: { version, ...values },
      });

      expect(response.status).toBe(200);

      const { [resourceKey]: item } = await parseJson({ response, schema });

      expect(item).toMatchObject({ ...values, version: version + 1 });
    });

    test("answers 409 for a stale version", async () => {
      const parentId = await idOfParent({ context, parent });
      const id = await seed(parentId);
      const version = await readVersion(id);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: { version: version + 1, ...(await valuesOf(parentId)) },
      });

      expect(response.status).toBe(409);
      expect(context.consoleError).toHaveBeenCalled();
      expect(await readVersion(id)).toBe(version);
    });

    test("answers 400 without a version", async () => {
      const parentId = await idOfParent({ context, parent });
      const id = await seed(parentId);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: await valuesOf(parentId),
      });

      expect(response.status).toBe(400);
    });

    test("updates nothing for a user outside the organization", async () => {
      const parentId = await idOfParent({ context, parent });
      const id = await seed(parentId);
      const version = await readVersion(id);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.outsider,
        body: { version, ...(await valuesOf(parentId)) },
      });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect(await readVersion(id)).toBe(version);
    });
  });

export const testDelete = ({
  context,
  schema,
  rootPath,
  resourceKey,
  parent,
  seed,
  idOf = idOfRecord,
}: ItemResourceArgs) =>
  describe("delete", () => {
    test("answers 401 without a session", async () => {
      const id = await seed(await idOfParent({ context, parent }));

      const response = await context.request({ path: `${rootPath}/${id}`, method: "DELETE" });

      expect(response.status).toBe(401);
    });

    test("deletes the item", async () => {
      const id = await seed(await idOfParent({ context, parent }));

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "DELETE",
        user: context.owner,
      });

      expect(response.status).toBe(204);

      const found = await context.request({ path: `${rootPath}/${id}`, user: context.owner });

      expect(found.status).toBe(404);
    });

    test("answers 404 to a user outside the organization", async () => {
      const id = await seed(await idOfParent({ context, parent }));

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "DELETE",
        user: context.outsider,
      });

      expect(response.status).toBe(404);

      const item = await readItem({ context, schema, rootPath, resourceKey, id });

      expect(idOf(item)).toBe(id);
    });

    test("answers 400 for an invalid id", async () => {
      const response = await context.request({
        path: `${rootPath}/not-a-uuid`,
        method: "DELETE",
        user: context.owner,
      });

      expect(response.status).toBe(400);
    });
  });

export const testStreamId = <T>({
  name,
  db,
  tables,
  seed,
  request,
}: {
  name: string;
  db: () => PostgresDbInstance;
  tables: string[];
  seed: () => Promise<T>;
  request: (args: { seeded: T; streamId?: string }) => Promise<Response>;
}) => {
  test.each([crypto.randomUUID(), undefined])(
    `notifies the changes when ${name} with the stream id %p`,
    async (streamId) => {
      const seeded = await seed();

      const result = await changesDuring({
        client: db().$client,
        fn: async () => {
          const response = await request({ seeded, streamId });

          return response.ok
            ? { status: "success", result: undefined }
            : { status: "error", err: new Error(await response.text()) };
        },
      });

      expect(result).toEqual({
        status: "success",
        changes: tables.map((table) => ({ table, streamId: streamId ?? null })),
      });
    },
  );
};

export const testInvoiceAction = ({
  context,
  action,
  seed,
  body,
}: {
  context: ResourceTest;
  action: string;
  seed: () => Promise<string>;
  body?: Json;
}) => {
  const path = (invoiceId: string): string => `/billing/invoices/${invoiceId}/${action}`;

  test("answers 401 without a session", async () => {
    const invoiceId = await seed();

    const response = await context.request({ path: path(invoiceId), method: "POST", body });

    expect(response.status).toBe(401);
  });

  test("answers 400 for an invalid invoice id", async () => {
    const response = await context.request({
      path: path("not-a-uuid"),
      method: "POST",
      user: context.owner,
      body,
    });

    expect(response.status).toBe(400);
  });

  test("changes nothing for a user outside the organization", async () => {
    const invoiceId = await seed();
    const status = await invoiceStatus({ context, invoiceId });

    const response = await context.request({
      path: path(invoiceId),
      method: "POST",
      user: context.outsider,
      body,
    });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(await invoiceStatus({ context, invoiceId })).toBe(status);
  });
};

export const workingScheduleIdOf = async ({
  db,
  organizationId,
}: {
  db: PostgresDbInstance;
  organizationId: string;
}): Promise<string> => {
  const [row] = await db
    .insert(workingSchedules)
    .values({ organizationId, weeklyHours: 42 })
    .returning();
  assertNonNullish(row);
  return row.id;
};

export const createPeriod = async ({
  db,
  organizationId,
  year = 2026,
}: {
  db: PostgresDbInstance;
  organizationId: string;
  year?: number;
}): Promise<string> => {
  const [row] = await db
    .insert(periods)
    .values({
      organizationId,
      startOn: new Date(`${year}-01-01`),
      endOn: new Date(`${year}-12-31`),
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

export const createDraftInvoiceWithLine = async ({
  db,
  organizationId,
}: {
  db: PostgresDbInstance;
  organizationId: string;
}): Promise<string> => {
  await createPeriod({ db, organizationId });

  const clientId = await createClient(db, organizationId);
  const invoiceId = await createDraftInvoice(db, { organizationId, clientId });
  await createLine(db, invoiceId, "Item line", { unitPrice: 1000n });

  return invoiceId;
};

export const addReviewer = async ({
  db,
  organizationId,
  user: { id: userId },
}: Pick<ResourceTest, "db" | "organizationId"> & { user: TestUser }): Promise<void> => {
  await db.insert(memberships).values({ organizationId, userId, role: MembershipRole.REVIEWER });
};

export const createOpenInvoice = async ({
  db,
  owner: { id: userId },
  organizationId,
}: Pick<ResourceTest, "db" | "owner" | "organizationId">): Promise<string> => {
  const invoiceId = await createDraftInvoiceWithLine({ db, organizationId });

  const result = await OpenInvoiceService.create({ db, userId, invoiceId }).open();

  if (result.status === "error") {
    throw result.err;
  }

  return invoiceId;
};

export const invoiceStatus = async ({
  context: { db },
  invoiceId,
}: {
  context: Pick<ResourceTest, "db">;
  invoiceId: string;
}): Promise<Option<string>> => {
  const [row] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
  return row?.status;
};

export const createJournalEntry = async ({
  db,
  owner: { id: userId },
  organizationId,
}: Pick<ResourceTest, "db" | "owner" | "organizationId">): Promise<{
  id: string;
  debitAccountId: string;
  creditAccountId: string;
}> => {
  const debitAccountId = await leafAccountId(db, organizationId, AccountType.ASSET);
  const creditAccountId = await leafAccountId(db, organizationId, AccountType.INCOME);

  const posting = {
    description: "Posting",
    currency: "CHF",
    exchangeRate: EXCHANGE_RATE_ONE,
    vatRateId: null,
  };

  const result = await CreateJournalService.create({ db, userId, organizationId }).create({
    values: {
      entry: { validOn: new Date("2026-06-15"), reference: "ENTRY" },
      postings: [
        { ...posting, accountId: debitAccountId, debit: 1000n, credit: 0n },
        { ...posting, accountId: creditAccountId, debit: 0n, credit: 1000n },
      ],
    },
  });

  if (result.status === "error") {
    throw result.err;
  }

  return { id: result.result.entry.id, debitAccountId, creditAccountId };
};
