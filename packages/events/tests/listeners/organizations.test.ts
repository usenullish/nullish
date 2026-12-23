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
import { type StartedEvents, startEvents } from "../../src";

const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ORGANIZATION_ID = "22222222-2222-4222-8222-222222222222";

const CHANGED = { done: false, value: { type: "changed" } } as const;
const DONE = { done: true, value: undefined } as const;

const payloadFor = (organizationId: string): string =>
  JSON.stringify({ organizationId, schema: "billing", table: "clients" });

describe("OrganizationListener", () => {
  let db: DbInstance;
  let events: StartedEvents;
  let controller: AbortController;
  let consoleError: Mock<typeof console.error>;

  const stream = (organizationId: string) =>
    events.streamers.organizations.stream({ organizationId, signal: controller.signal });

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

    const started = await startEvents({ db });

    if (started.status === "error") {
      throw started.err;
    }

    events = started.result;
  });

  afterEach(async () => {
    await events.close();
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

  test("ends the open streams when the events close", async () => {
    const open = stream(ORGANIZATION_ID).next();

    await events.close();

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
