import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { MembershipRole } from "@usenullish/nullish-schema/db";
import {
  createOrganization,
  memberships,
  organizations,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../_test-utils";

const CHANNEL = "membership_deletions";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const notificationsDuring = async (fn: () => Promise<unknown>): Promise<unknown[]> => {
  const end = crypto.randomUUID();
  const payloads: string[] = [];
  const { promise: ended, resolve } = Promise.withResolvers<void>();

  const subscription = await client.listen(CHANNEL, (payload) => {
    if (payload === end) {
      resolve();
      return;
    }

    payloads.push(payload);
  });

  try {
    await fn();
    await client.notify(CHANNEL, end);
    await ended;
  } finally {
    await subscription.unlisten();
  }

  return payloads.map((payload) => JSON.parse(payload));
};

describe("core.notify_membership_deletions on core.memberships", () => {
  let organizationId: string;

  const addMember = async (): Promise<string> => {
    const [row] = await db
      .insert(memberships)
      .values({ organizationId, userId: TEST_OTHER_USER_ID, role: MembershipRole.ACCOUNTANT })
      .returning({ id: memberships.id });

    assertNonNullish(row);

    return row.id;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
  });

  test("notifies the organization and the user when a membership is deleted", async () => {
    const membershipId = await addMember();

    const notifications = await notificationsDuring(() =>
      db.delete(memberships).where(eq(memberships.id, membershipId)),
    );

    expect(notifications).toEqual([{ organizationId, userId: TEST_OTHER_USER_ID, streamId: null }]);
  });

  test("notifies the stream of an admin who removes a member", async () => {
    const streamId = crypto.randomUUID();
    const membershipId = await addMember();

    const notifications = await notificationsDuring(() =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
        await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
        await tx.execute(sql`SELECT core.set_current_stream_id(${streamId})`);
        await tx.execute(sql`SELECT id FROM core.delete_organization_member(${membershipId})`);
      }),
    );

    expect(notifications).toEqual([{ organizationId, userId: TEST_OTHER_USER_ID, streamId }]);
  });

  test("notifies each member when the organization is deleted", async () => {
    await addMember();

    await db
      .update(organizations)
      .set({ deletedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) })
      .where(eq(organizations.id, organizationId));

    const notifications = await notificationsDuring(() =>
      db.delete(organizations).where(eq(organizations.id, organizationId)),
    );

    expect(notifications).toHaveLength(2);
    expect(notifications).toContainEqual({ organizationId, userId: TEST_USER_ID, streamId: null });
    expect(notifications).toContainEqual({
      organizationId,
      userId: TEST_OTHER_USER_ID,
      streamId: null,
    });
  });

  test("does not notify when a membership is created or updated", async () => {
    const notifications = await notificationsDuring(async () => {
      await addMember();

      await db
        .update(memberships)
        .set({ role: MembershipRole.ADMIN })
        .where(
          and(
            eq(memberships.organizationId, organizationId),
            eq(memberships.userId, TEST_OTHER_USER_ID),
          ),
        );
    });

    expect(notifications).toEqual([]);
  });

  test("does not notify when the transaction is rolled back", async () => {
    const membershipId = await addMember();

    const notifications = await notificationsDuring(() =>
      db
        .transaction(async (tx) => {
          await tx.delete(memberships).where(eq(memberships.id, membershipId));
          throw new Error("rollback");
        })
        .catch(() => undefined),
    );

    expect(notifications).toEqual([]);
  });
});
