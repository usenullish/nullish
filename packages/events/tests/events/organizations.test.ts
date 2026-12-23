import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { OrganizationStreamer } from "../../src/listeners/organizations/streamer";

const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ORGANIZATION_ID = "22222222-2222-4222-8222-222222222222";

const CHANGED = { done: false, value: { type: "clients.changed" } } as const;
const DONE = { done: true, value: undefined } as const;

describe("OrganizationStreamer", () => {
  let events: OrganizationStreamer;
  let controller: AbortController;

  const stream = (organizationId: string) =>
    events.stream({ channel: organizationId, signal: controller.signal });

  beforeEach(() => {
    events = OrganizationStreamer.create();
    controller = new AbortController();
  });

  afterEach(() => {
    events.close();
  });

  test("notifies every subscriber of the organization", async () => {
    const first = stream(ORGANIZATION_ID).next();
    const second = stream(ORGANIZATION_ID).next();

    events.notify({ organizationId: ORGANIZATION_ID, type: "clients.changed" });

    expect(await first).toEqual(CHANGED);
    expect(await second).toEqual(CHANGED);
  });

  test("never notifies the subscribers of another organization", async () => {
    const own = stream(ORGANIZATION_ID).next();
    const other = stream(OTHER_ORGANIZATION_ID).next();

    events.notify({ organizationId: OTHER_ORGANIZATION_ID, type: "clients.changed" });
    expect(await other).toEqual(CHANGED);

    controller.abort();
    expect(await own).toEqual(DONE);
  });

  test("notifies each change", async () => {
    const changes = stream(ORGANIZATION_ID);

    const first = changes.next();
    events.notify({ organizationId: ORGANIZATION_ID, type: "clients.changed" });
    events.notify({ organizationId: ORGANIZATION_ID, type: "clients.changed" });

    expect(await first).toEqual(CHANGED);
    expect(await changes.next()).toEqual(CHANGED);
  });

  test("ends the stream of an aborted subscriber only", async () => {
    const aborted = new AbortController();

    const left = events.stream({ channel: ORGANIZATION_ID, signal: aborted.signal }).next();
    const stayed = stream(ORGANIZATION_ID).next();

    aborted.abort();
    expect(await left).toEqual(DONE);

    events.notify({ organizationId: ORGANIZATION_ID, type: "clients.changed" });
    expect(await stayed).toEqual(CHANGED);
  });

  test("ends the open streams when closed", async () => {
    const open = stream(ORGANIZATION_ID).next();

    events.close();

    expect(await open).toEqual(DONE);
  });
});
