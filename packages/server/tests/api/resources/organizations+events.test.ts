import { afterEach, beforeEach, describe, expect, mock, type Mock, spyOn, test } from "bun:test";
import { OpenAPIHono } from "@hono/zod-openapi";
import { assertNonNullish, nonNullish, type Nullable } from "@usenullish/nullish-common";
import { DbInstance } from "@usenullish/nullish-db";
import { envDbUrl } from "@usenullish/nullish-env";
import { NotificationChannel } from "@usenullish/nullish-schema/db";
import type { StreamOrganizationEvents } from "@usenullish/nullish-schema/events";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import { ErrorCode } from "@usenullish/nullish-schema/server";
import type { Storage } from "@usenullish/nullish-storage";
import type { ApiEnv } from "../../../src/api/types/api";
import type { App } from "../../../src/api/types/app";
import { loadWorkersMiddleware } from "../../../src/api/middlewares/workers";
import { OrganizationsEventsHandlers } from "../../../src/api/resources/_organizations+events";
import { OrganizationsEvents } from "../../../../events/src/events.organizations";
import { ResourceTest, type TestUser } from "./_test-utils";

const CONNECTED =
  /^event: connected\ndata: \{"type":"connected","streamId":"(?<streamId>[0-9a-f-]{36})"\}\n\n$/;

const changedBy = (streamId: Nullable<string>): string =>
  `event: clients.changed\ndata: ${JSON.stringify({ type: "clients.changed", streamId })}\n\n`;

describe("organization events maximum duration", () => {
  const MAX_DURATION_MS = 15 * 60 * 1000;

  test.each(["GET", "HEAD"])("ends a %s stream whose events are not read", async (method) => {
    const setTimeout = spyOn(globalThis, "setTimeout");

    const streaming = Promise.withResolvers<void>();
    const released = Promise.withResolvers<void>();

    const organizations = {
      join: async () => ({
        status: "success",
        result: {
          stream: async function* ({ signal }: { signal: AbortSignal }) {
            while (!signal.aborted) {
              streaming.resolve();
              yield { type: "clients.changed", streamId: null };
            }
          },
        },
      }),
    } as unknown as StreamOrganizationEvents;

    const app = new OpenAPIHono<ApiEnv>();

    app.use("*", async (context, next) => {
      context.set("caller", {
        type: "user",
        userId: crypto.randomUUID(),
      } as ApiEnv["Variables"]["caller"]);
      context.set("usage", { type: "events", reservation: { release: released.resolve } });
      context.set("workers", {
        events: { organizations },
      } as ApiEnv["Variables"]["workers"]);
      await next();
    });

    OrganizationsEventsHandlers.create({ app }).register();

    try {
      const response = await app.request(
        `/organizations/${crypto.randomUUID()}/events`,
        { method },
        { server: { timeout: mock() } },
      );

      expect(response.status).toBe(200);

      await streaming.promise;

      const maxDuration = setTimeout.mock.calls.find(([, delay]) => delay === MAX_DURATION_MS);
      assertNonNullish(maxDuration);
      const [end] = maxDuration;
      end();

      expect(await released.promise).toBeUndefined();
    } finally {
      setTimeout.mockRestore();
    }
  });
});

describe("organization events", () => {
  const context = ResourceTest.init({ resource: OrganizationsEventsHandlers });

  let db: DbInstance;
  let organizations: OrganizationsEvents;
  let join: Mock<OrganizationsEvents["join"]>;
  let consoleError: Mock<typeof console.error>;

  const createApp = (): App => {
    const app = new OpenAPIHono<ApiEnv>();
    app.use(
      "*",
      loadWorkersMiddleware({
        jobs: {} as TriggerJobs,
        storage: {} as Storage,
        mail: null,
        payments: null,
        events: { organizations },
      }),
    );
    app.route("/", context.createApp());
    return app;
  };

  const open = async ({
    user,
    organizationId = context.organizationId,
  }: { user?: TestUser; organizationId?: string } = {}): Promise<Response> =>
    await createApp().request(
      `/organizations/${organizationId}/events`,
      { headers: { ...(nonNullish(user) && { Cookie: user.cookie }) } },
      { server: { timeout: mock() } },
    );

  const openStream = async ({ user }: { user: TestUser }) => {
    const response = await open({ user });
    expect(response.status).toBe(200);
    assertNonNullish(response.body);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    const read = async () => {
      const { done, value } = await reader.read();
      return { done, text: decoder.decode(value) };
    };

    const { text } = await read();
    const streamId = CONNECTED.exec(text)?.groups?.streamId;
    assertNonNullish(streamId);

    return { response, reader, read, streamId };
  };

  const change = async ({ streamId = null }: { streamId?: Nullable<string> } = {}) =>
    await context.db.$client.notify(
      NotificationChannel.ORGANIZATION_CHANGES,
      JSON.stringify({
        organizationId: context.organizationId,
        schema: "billing",
        table: "clients",
        streamId,
      }),
    );

  beforeEach(async () => {
    consoleError = spyOn(console, "error").mockImplementation(() => {});
    db = DbInstance.open({ url: envDbUrl() });
    organizations = await OrganizationsEvents.start({ db });
    join = spyOn(organizations, "join");
  });

  afterEach(async () => {
    await organizations.close();
    await db.close();
    consoleError.mockRestore();
  });

  test("refuses a caller who is not signed in", async () => {
    const response = await open();

    expect(response.status).toBe(401);
    expect(join).not.toHaveBeenCalled();
  });

  test("refuses an invalid organization id", async () => {
    const response = await open({ user: context.owner, organizationId: "invalid" });

    expect(response.status).toBe(400);
    expect(join).not.toHaveBeenCalled();
  });

  test("refuses to stream when no usage is reserved", async () => {
    const useCustomMiddleware = spyOn(
      OrganizationsEventsHandlers.prototype,
      "useCustomMiddleware",
    ).mockImplementation(() => {});

    try {
      const response = await open({ user: context.owner });

      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({
        error: "Internal server error",
        code: ErrorCode.UNEXPECTED,
      });
      expect(join).not.toHaveBeenCalled();
      expect(consoleError).toHaveBeenCalledTimes(1);
    } finally {
      useCustomMiddleware.mockRestore();
    }
  });

  test("never lets a user join an organization they are not a member of", async () => {
    const response = await open({ user: context.outsider });

    expect(response.status).toBe(422);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  test("lets a member join the channel of their organization only", async () => {
    const { response, reader } = await openStream({ user: context.owner });

    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    expect(join).toHaveBeenCalledTimes(1);
    expect(join.mock.lastCall?.[0].channel).toBe(context.organizationId);

    await reader.cancel();
  });

  test("gives each stream its own id", async () => {
    const first = await openStream({ user: context.owner });
    const second = await openStream({ user: context.owner });

    expect(first.streamId).not.toBe(second.streamId);

    await Promise.all([first, second].map(({ reader }) => reader.cancel()));
  });

  test("sends an event with only its type and stream id for each change", async () => {
    const { reader, read } = await openStream({ user: context.owner });

    await change();
    expect(await read()).toEqual({ done: false, text: changedBy(null) });

    await change();
    expect(await read()).toEqual({ done: false, text: changedBy(null) });

    await reader.cancel();
  });

  test("tells every stream, the source included, which one made the change", async () => {
    const source = await openStream({ user: context.owner });
    const other = await openStream({ user: context.owner });

    await change({ streamId: source.streamId });

    const expected = { done: false, text: changedBy(source.streamId) };
    expect(await source.read()).toEqual(expected);
    expect(await other.read()).toEqual(expected);

    await Promise.all([source, other].map(({ reader }) => reader.cancel()));
  });

  test("refuses a sixth stream until one of the user disconnects", async () => {
    const first = await openStream({ user: context.owner });
    const others = [
      await openStream({ user: context.owner }),
      await openStream({ user: context.owner }),
      await openStream({ user: context.owner }),
      await openStream({ user: context.owner }),
    ];

    expect((await open({ user: context.owner })).status).toBe(429);

    await first.reader.cancel();

    const reopened = await openStream({ user: context.owner });

    await Promise.all([reopened, ...others].map(({ reader }) => reader.cancel()));
  });

  test("does not count the streams it refused", async () => {
    for (let attempt = 0; attempt < 6; attempt++) {
      expect((await open({ user: context.outsider })).status).toBe(422);
    }
  });
});
