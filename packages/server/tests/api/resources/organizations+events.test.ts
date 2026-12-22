import { afterEach, beforeEach, describe, expect, mock, type Mock, spyOn, test } from "bun:test";
import { OpenAPIHono } from "@hono/zod-openapi";
import { assertNonNullish, nonNullish } from "@usenullish/nullish-common";
import { DbAdminContext } from "@usenullish/nullish-db";
import { EventChannel } from "@usenullish/nullish-schema/events";
import type { ApiEnv } from "../../../src/api/types/api";
import type { App } from "../../../src/api/types/app";
import { loadEventsMiddleware } from "../../../src/api/middlewares/events";
import { OrganizationsEventsHandlers } from "../../../src/api/resources/_organizations+events";
import { OrganizationListener } from "../../../../events/src/listeners/organizations";
import { ResourceTest, type TestUser } from "./_test-utils";

const CONNECTED = 'event: connected\ndata: {"type":"connected"}\n\n';
const CHANGED = 'event: changed\ndata: {"type":"changed"}\n\n';

describe("organization events", () => {
  const context = ResourceTest.init({ resource: OrganizationsEventsHandlers });

  let db: DbAdminContext;
  let organizations: OrganizationListener;
  let streamEvents: Mock<OrganizationListener["stream"]>;

  const createApp = (): App => {
    const app = new OpenAPIHono<ApiEnv>();
    app.use("*", loadEventsMiddleware({ organizations }));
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

    expect(await read()).toEqual({ done: false, text: CONNECTED });

    const [args] = streamEvents.mock.lastCall ?? [];
    assertNonNullish(args);

    return { response, reader, read, args };
  };

  const change = async () =>
    await context.db.$client.notify(
      EventChannel.ORGANIZATION_CHANGES,
      JSON.stringify({
        organizationId: context.organizationId,
        schema: "billing",
        table: "clients",
      }),
    );

  beforeEach(async () => {
    db = await DbAdminContext.open();
    organizations = await OrganizationListener.start({ db });
    streamEvents = spyOn(organizations, "stream");
  });

  afterEach(async () => {
    await organizations.stop();
    await db.close();
  });

  test("refuses a caller who is not signed in", async () => {
    const response = await open();

    expect(response.status).toBe(401);
    expect(streamEvents).not.toHaveBeenCalled();
  });

  test("refuses an invalid organization id", async () => {
    const response = await open({ user: context.owner, organizationId: "invalid" });

    expect(response.status).toBe(400);
    expect(streamEvents).not.toHaveBeenCalled();
  });

  test("never subscribes a user to an organization they are not a member of", async () => {
    const response = await open({ user: context.outsider });

    expect(response.status).toBe(404);
    expect(streamEvents).not.toHaveBeenCalled();
  });

  test("subscribes a member to their organization only", async () => {
    const { response, reader, args } = await openStream({ user: context.owner });

    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    expect(streamEvents).toHaveBeenCalledTimes(1);
    expect(args.organizationId).toBe(context.organizationId);

    await reader.cancel();
  });

  test("sends an event without any data for each change", async () => {
    const { reader, read } = await openStream({ user: context.owner });

    await change();
    expect(await read()).toEqual({ done: false, text: CHANGED });

    await change();
    expect(await read()).toEqual({ done: false, text: CHANGED });

    await reader.cancel();
  });

  test("ends the subscription when the client disconnects", async () => {
    const { reader, args } = await openStream({ user: context.owner });

    expect(args.signal.aborted).toBeFalse();

    await reader.cancel();

    expect(args.signal.aborted).toBeTrue();
  });
});
