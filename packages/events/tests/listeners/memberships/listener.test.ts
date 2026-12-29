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
import { Subscribers } from "../../../src/listeners/_subscribers";
import { MembershipListener } from "../../../src/listeners/memberships/listener";
import { OrganizationStreamer } from "../../../src/listeners/organizations/streamer";

const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";
const STREAM_ID = "22222222-2222-4222-8222-222222222222";

const USER_ID = "user-1";
const OTHER_USER_ID = "user-2";

const PAYLOAD = JSON.stringify({
  organizationId: ORGANIZATION_ID,
  userId: USER_ID,
  streamId: STREAM_ID,
});

const DELETED = {
  done: false,
  value: { type: "memberships.deleted", streamId: STREAM_ID },
} as const;

describe("MembershipListener", () => {
  let db: DbInstance;
  let streamer: OrganizationStreamer;
  let subscribers: Subscribers;
  let listener: MembershipListener;
  let consoleError: Mock<typeof console.error>;

  const stream = () => streamer.stream({ channel: ORGANIZATION_ID, signals: [] });

  const notify = async (payload: string) =>
    await db.connection.$client.notify(NotificationChannel.MEMBERSHIP_DELETIONS, payload);

  beforeAll(async () => {
    const opened = await openDb();

    if (opened.status === "error") {
      throw opened.err;
    }

    db = opened.result;
  });

  beforeEach(async () => {
    consoleError = spyOn(console, "error").mockImplementation(() => {});

    streamer = OrganizationStreamer.create();
    subscribers = Subscribers.create();
    listener = MembershipListener.create({ db, streamer, subscribers });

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

  test("notifies the organization without telling who was removed", async () => {
    const deleted = stream().next();

    await notify(PAYLOAD);

    expect(await deleted).toEqual(DELETED);
    expect(consoleError).not.toHaveBeenCalled();
  });

  test("disconnects the removed member only", async () => {
    const removed = subscribers.add({ channel: ORGANIZATION_ID, userId: USER_ID });
    const stayed = subscribers.add({ channel: ORGANIZATION_ID, userId: OTHER_USER_ID });
    const deleted = stream().next();

    await notify(PAYLOAD);
    await deleted;

    expect(removed.controller.signal.aborted).toBeTrue();
    expect(stayed.controller.signal.aborted).toBeFalse();
  });

  test.each([
    "invalid",
    "{}",
    JSON.stringify({ organizationId: ORGANIZATION_ID, streamId: null }),
    JSON.stringify({ organizationId: ORGANIZATION_ID, userId: USER_ID }),
  ])("logs the invalid payload %p and keeps listening", async (payload) => {
    const deleted = stream().next();

    await notify(payload);
    await notify(PAYLOAD);

    expect(await deleted).toEqual(DELETED);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });
});
