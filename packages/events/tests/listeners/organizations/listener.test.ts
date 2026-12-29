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
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { NotificationChannel } from "@usenullish/nullish-schema/db";
import { OrganizationListener } from "../../../src/listeners/organizations/listener";
import { OrganizationStreamer } from "../../../src/listeners/organizations/streamer";

const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ORGANIZATION_ID = "22222222-2222-4222-8222-222222222222";

const CHANGED = { done: false, value: { type: "clients.changed", streamId: null } } as const;

const payloadFor = (organizationId: string): string =>
  JSON.stringify({ organizationId, schema: "billing", table: "clients", streamId: null });

describe("OrganizationListener", () => {
  let db: DbInstance;
  let streamer: OrganizationStreamer;
  let listener: OrganizationListener;
  let controller: AbortController;
  let consoleError: Mock<typeof console.error>;

  const stream = (organizationId: string) =>
    streamer.stream({ channel: organizationId, signals: [controller.signal] });

  const notify = async (payload: string) =>
    await db.connection.$client.notify(NotificationChannel.ORGANIZATION_CHANGES, payload);

  beforeAll(async () => {
    const opened = await openDb();

    if (opened.status === "error") {
      throw opened.err;
    }

    db = opened.result;
  });

  beforeEach(async () => {
    consoleError = spyOn(console, "error").mockImplementation(() => {});
    controller = new AbortController();

    streamer = OrganizationStreamer.create();
    listener = OrganizationListener.create({ db, streamer });

    await listener.listen();
  });

  afterEach(async () => {
    streamer.close();
    await listener.close();
    consoleError.mockRestore();
  });

  afterAll(async () => {
    await db.close();
  });

  test("notifies the subscribers of the organization", async () => {
    const changed = stream(ORGANIZATION_ID).next();

    await notify(payloadFor(OTHER_ORGANIZATION_ID));
    await notify(payloadFor(ORGANIZATION_ID));

    expect(await changed).toEqual(CHANGED);
    expect(consoleError).not.toHaveBeenCalled();
  });

  test("tells the subscribers which stream made the change", async () => {
    const streamId = crypto.randomUUID();
    const changed = stream(ORGANIZATION_ID).next();

    await notify(
      JSON.stringify({
        organizationId: ORGANIZATION_ID,
        schema: "billing",
        table: "clients",
        streamId,
      }),
    );

    expect(await changed).toEqual({ done: false, value: { type: "clients.changed", streamId } });
  });

  test("logs the change of a table without an event and sends nothing", async () => {
    const changes = stream(ORGANIZATION_ID);
    const changed = changes.next();

    await notify(
      JSON.stringify({
        organizationId: ORGANIZATION_ID,
        schema: "payroll",
        table: "wage_types",
        streamId: null,
      }),
    );
    await notify(payloadFor(ORGANIZATION_ID));

    expect(await changed).toEqual(CHANGED);

    const next = changes.next();
    controller.abort();
    expect((await next).done).toBeTrue();
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  test.each([
    "invalid",
    "{}",
    JSON.stringify({
      organizationId: ORGANIZATION_ID,
      schema: "billing",
      table: "clients",
      streamId: null,
      id: OTHER_ORGANIZATION_ID,
    }),
    JSON.stringify({ organizationId: ORGANIZATION_ID, schema: "billing", table: "clients" }),
    JSON.stringify({
      organizationId: ORGANIZATION_ID,
      schema: "billing",
      table: "clients",
      streamId: "invalid",
    }),
  ])("logs the invalid payload %p and keeps listening", async (payload) => {
    const changed = stream(ORGANIZATION_ID).next();

    await notify(payload);
    await notify(payloadFor(ORGANIZATION_ID));

    expect(await changed).toEqual(CHANGED);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  test("stops notifying once closed", async () => {
    const closedStreamer = OrganizationStreamer.create();
    const closedListener = OrganizationListener.create({ db, streamer: closedStreamer });

    await closedListener.listen();
    await closedListener.close();

    const missed = closedStreamer
      .stream({ channel: ORGANIZATION_ID, signals: [controller.signal] })
      .next();
    const changed = stream(ORGANIZATION_ID).next();

    await notify(payloadFor(ORGANIZATION_ID));
    expect(await changed).toEqual(CHANGED);

    closedStreamer.close();
    expect((await missed).done).toBeTrue();
  });
});
