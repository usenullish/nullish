import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  clients,
  createClient,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_USER_ID,
} from "../_test-utils";

const CHANNEL = "organization_changes";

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

describe("core.notify_organization_changes on billing.clients", () => {
  let organizationId: string;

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

  test("notifies the organization and the table when a client is created", async () => {
    const notifications = await notificationsDuring(() => createClient(db, organizationId));

    expect(notifications).toEqual([
      { organizationId, schema: "billing", table: "clients", streamId: null },
    ]);
  });

  test("notifies when a client is updated", async () => {
    const clientId = await createClient(db, organizationId);

    const notifications = await notificationsDuring(() =>
      db.update(clients).set({ name: "Renamed Client" }).where(eq(clients.id, clientId)),
    );

    expect(notifications).toEqual([
      { organizationId, schema: "billing", table: "clients", streamId: null },
    ]);
  });

  test("notifies when a client is deleted", async () => {
    const clientId = await createClient(db, organizationId);

    const notifications = await notificationsDuring(() =>
      db.delete(clients).where(eq(clients.id, clientId)),
    );

    expect(notifications).toEqual([
      { organizationId, schema: "billing", table: "clients", streamId: null },
    ]);
  });

  test("notifies once for all the clients created in a transaction", async () => {
    const notifications = await notificationsDuring(() =>
      db.transaction(async (tx) => {
        await tx.insert(clients).values({ organizationId, name: "First Client" });
        await tx.insert(clients).values({ organizationId, name: "Second Client" });
      }),
    );

    expect(notifications).toHaveLength(1);
  });

  test("notifies each organization of its own changes", async () => {
    const otherOrganizationId = await createOrganization(db);

    const notifications = await notificationsDuring(async () => {
      await createClient(db, organizationId);
      await createClient(db, otherOrganizationId);
    });

    expect(notifications).toEqual([
      { organizationId, schema: "billing", table: "clients", streamId: null },
      { organizationId: otherOrganizationId, schema: "billing", table: "clients", streamId: null },
    ]);
  });

  test("notifies the stream making the change", async () => {
    const streamId = crypto.randomUUID();

    const notifications = await notificationsDuring(() =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SELECT core.set_current_stream_id(${streamId})`);
        await tx.insert(clients).values({ organizationId, name: "Test Client" });
      }),
    );

    expect(notifications).toEqual([
      { organizationId, schema: "billing", table: "clients", streamId },
    ]);
  });

  test("notifies the stream of a change made as the authenticated user", async () => {
    const streamId = crypto.randomUUID();

    const notifications = await notificationsDuring(() =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
        await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
        await tx.execute(sql`SELECT auth.set_current_caller('user')`);
        await tx.execute(sql`SELECT core.set_current_stream_id(${streamId})`);
        await tx.insert(clients).values({ organizationId, name: "Test Client" });
      }),
    );

    expect(notifications).toEqual([
      { organizationId, schema: "billing", table: "clients", streamId },
    ]);
  });

  test("forgets the stream once the transaction ends", async () => {
    const connection = await client.reserve();

    try {
      await connection.begin(async (tx) => {
        await tx`SELECT core.set_current_stream_id(${crypto.randomUUID()})`;
      });

      const [row] = await connection`SELECT core.current_stream_id() AS "streamId"`;

      expect(row.streamId).toBeNull();
    } finally {
      connection.release();
    }
  });

  test("does not notify when the transaction is rolled back", async () => {
    const notifications = await notificationsDuring(() =>
      db
        .transaction(async (tx) => {
          await tx.insert(clients).values({ organizationId, name: "Test Client" });
          throw new Error("rollback");
        })
        .catch(() => undefined),
    );

    expect(notifications).toEqual([]);
  });
});
