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
import { EventChannel } from "@usenullish/nullish-schema/events";
import { type StartedListeners, startListeners } from "../../src";

const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ORGANIZATION_ID = "22222222-2222-4222-8222-222222222222";

const CHANGED = { done: false, value: { type: "changed" } } as const;
const DONE = { done: true, value: undefined } as const;

const payloadFor = (organizationId: string): string =>
  JSON.stringify({ organizationId, schema: "billing", table: "clients" });

describe("OrganizationListener", () => {
  let db: DbInstance;
  let listeners: StartedListeners;
  let controller: AbortController;
  let consoleError: Mock<typeof console.error>;

  const stream = (organizationId: string) =>
    listeners.organizations.stream({ organizationId, signal: controller.signal });

  const notify = async (payload: string) =>
    await db.connection.$client.notify(EventChannel.ORGANIZATION_CHANGES, payload);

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

    const started = await startListeners();

    if (started.status === "error") {
      throw started.err;
    }

    listeners = started.result;
  });

  afterEach(async () => {
    await listeners.close();
    consoleError.mockRestore();
  });

  afterAll(async () => {
    await db.close();
  });

  test("dispatches a change to every subscriber of the organization", async () => {
    const first = stream(ORGANIZATION_ID).next();
    const second = stream(ORGANIZATION_ID).next();

    await notify(payloadFor(ORGANIZATION_ID));

    expect(await first).toEqual(CHANGED);
    expect(await second).toEqual(CHANGED);
    expect(consoleError).not.toHaveBeenCalled();
  });

  test("never dispatches a change to the subscribers of another organization", async () => {
    const own = stream(ORGANIZATION_ID).next();
    const other = stream(OTHER_ORGANIZATION_ID).next();

    await notify(payloadFor(OTHER_ORGANIZATION_ID));
    expect(await other).toEqual(CHANGED);

    controller.abort();
    expect(await own).toEqual(DONE);
  });

  test("dispatches each change", async () => {
    const changes = stream(ORGANIZATION_ID);

    const first = changes.next();
    await notify(payloadFor(ORGANIZATION_ID));
    expect(await first).toEqual(CHANGED);

    const second = changes.next();
    await notify(payloadFor(ORGANIZATION_ID));
    expect(await second).toEqual(CHANGED);
  });

  test("ends the stream of an aborted subscriber only", async () => {
    const aborted = new AbortController();

    const left = listeners.organizations
      .stream({ organizationId: ORGANIZATION_ID, signal: aborted.signal })
      .next();
    const stayed = stream(ORGANIZATION_ID).next();

    aborted.abort();
    expect(await left).toEqual(DONE);

    await notify(payloadFor(ORGANIZATION_ID));
    expect(await stayed).toEqual(CHANGED);
  });

  test("ends the open streams when the listeners close", async () => {
    const open = stream(ORGANIZATION_ID).next();

    await listeners.close();

    expect(await open).toEqual(DONE);
  });

  test.each([
    "invalid",
    "{}",
    JSON.stringify({
      organizationId: ORGANIZATION_ID,
      schema: "billing",
      table: "clients",
      id: OTHER_ORGANIZATION_ID,
    }),
  ])("logs the invalid payload %p and keeps listening", async (payload) => {
    const changed = stream(ORGANIZATION_ID).next();

    await notify(payload);
    await notify(payloadFor(ORGANIZATION_ID));

    expect(await changed).toEqual(CHANGED);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });
});
