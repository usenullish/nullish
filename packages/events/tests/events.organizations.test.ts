import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { NotificationChannel } from "@usenullish/nullish-schema/db";
import {
  createClient,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../engine/tests/_test-utils";
import { EventsError } from "../src/events";
import { OrganizationsEvents } from "../src/events.organizations";

const DONE = { done: true, value: undefined } as const;

describe("OrganizationsEvents", () => {
  let db: DbInstance;
  let events: OrganizationsEvents;
  let controller: AbortController;

  let organizationId: string;
  let siblingOrganizationId: string;
  let otherOrganizationId: string;

  const join = async ({
    organizationId: channel,
    userId = TEST_USER_ID,
    joined = events,
  }: {
    organizationId: string;
    userId?: typeof TEST_USER_ID;
    joined?: OrganizationsEvents;
  }) => {
    const result = await joined.join({ channel, userId });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result.stream({ signal: controller.signal });
  };

  const notify = async (args: { organizationId: string; streamId: string }) =>
    await db.connection.$client.notify(
      NotificationChannel.ORGANIZATION_CHANGES,
      JSON.stringify({ schema: "billing", table: "clients", ...args }),
    );

  beforeAll(async () => {
    const opened = await openDb();

    if (opened.status === "error") {
      throw opened.err;
    }

    db = opened.result;

    await resetDb(db.connection);
    await seedUsers(db.connection);

    organizationId = await createOrganization(db.connection, TEST_USER_ID);
    siblingOrganizationId = await createOrganization(db.connection, TEST_USER_ID);
    otherOrganizationId = await createOrganization(db.connection, TEST_OTHER_USER_ID);

    events = await OrganizationsEvents.start({ db });
  });

  beforeEach(() => {
    controller = new AbortController();
  });

  afterEach(() => {
    controller.abort();
  });

  afterAll(async () => {
    await events.close();
    await resetDb(db.connection);
    await db.close();
  });

  describe("join", () => {
    test("streams the changes of the organization to a member", async () => {
      const changed = (await join({ organizationId })).next();

      await createClient(db.connection, organizationId);

      expect(await changed).toEqual({
        done: false,
        value: { type: "clients.changed", streamId: null },
      });
    });

    test("never streams the changes of another organization", async () => {
      const streamId = crypto.randomUUID();
      const changed = (await join({ organizationId })).next();

      await notify({ organizationId: otherOrganizationId, streamId: crypto.randomUUID() });
      await notify({ organizationId, streamId });

      expect(await changed).toEqual({ done: false, value: { type: "clients.changed", streamId } });
    });

    test("never streams the changes of another organization of the same user", async () => {
      const streamId = crypto.randomUUID();
      const changed = (await join({ organizationId })).next();

      await notify({ organizationId: siblingOrganizationId, streamId: crypto.randomUUID() });
      await notify({ organizationId, streamId });

      expect(await changed).toEqual({ done: false, value: { type: "clients.changed", streamId } });
    });

    test("streams to each user the changes of their own organization", async () => {
      const streamId = crypto.randomUUID();
      const otherStreamId = crypto.randomUUID();

      const own = (await join({ organizationId })).next();
      const other = (
        await join({ organizationId: otherOrganizationId, userId: TEST_OTHER_USER_ID })
      ).next();

      await notify({ organizationId, streamId });
      await notify({ organizationId: otherOrganizationId, streamId: otherStreamId });

      expect(await own).toEqual({ done: false, value: { type: "clients.changed", streamId } });
      expect(await other).toEqual({
        done: false,
        value: { type: "clients.changed", streamId: otherStreamId },
      });
    });

    test("refuses a user who is not a member of the organization", async () => {
      const result = await events.join({ channel: otherOrganizationId, userId: TEST_USER_ID });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EventsError);
      expect(result.err).toHaveProperty("message", `Organization ${otherOrganizationId} not found`);
    });

    test("refuses an organization that does not exist", async () => {
      const result = await events.join({ channel: TEST_MISSING_ID, userId: TEST_USER_ID });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EventsError);
      expect(result.err).toHaveProperty("message", `Organization ${TEST_MISSING_ID} not found`);
    });
  });

  describe("removed member", () => {
    const DELETED = {
      done: false,
      value: { type: "memberships.deleted", streamId: null },
    } as const;

    const removeMember = async (args: { organizationId: string; userId: string }) =>
      await db.connection.$client.notify(
        NotificationChannel.MEMBERSHIP_DELETIONS,
        JSON.stringify({ streamId: null, ...args }),
      );

    test("sends a last event to each of their streams and ends them", async () => {
      const first = await join({ organizationId });
      const second = await join({ organizationId });
      const last = [first.next(), second.next()];

      await removeMember({ organizationId, userId: TEST_USER_ID });

      expect(await Promise.all(last)).toEqual([DELETED, DELETED]);
      expect(await first.next()).toEqual(DONE);
      expect(await second.next()).toEqual(DONE);
    });

    test("keeps the streams of the other members", async () => {
      const streamId = crypto.randomUUID();
      const stayed = await join({ organizationId });
      const deleted = stayed.next();

      await removeMember({ organizationId, userId: TEST_OTHER_USER_ID });
      expect(await deleted).toEqual(DELETED);

      const changed = stayed.next();
      await notify({ organizationId, streamId });
      expect(await changed).toEqual({ done: false, value: { type: "clients.changed", streamId } });
    });

    test("keeps their streams of another organization", async () => {
      const streamId = crypto.randomUUID();
      const changed = (await join({ organizationId: siblingOrganizationId })).next();

      await removeMember({ organizationId, userId: TEST_USER_ID });
      await notify({ organizationId: siblingOrganizationId, streamId });

      expect(await changed).toEqual({ done: false, value: { type: "clients.changed", streamId } });
    });
  });

  describe("close", () => {
    test("ends the open streams", async () => {
      const closing = await OrganizationsEvents.start({ db });
      const open = (await join({ organizationId, joined: closing })).next();

      await closing.close();

      expect(await open).toEqual(DONE);
    });
  });
});
