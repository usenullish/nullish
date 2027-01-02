import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { ApprovalStatus } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { approvals, causeMessage, createMessage, resetDb, seedUsers } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_new_approval_is_pending", () => {
  let messageId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    messageId = await createMessage(db);
  });

  test.each([[ApprovalStatus.GRANTED], [ApprovalStatus.DENIED], [ApprovalStatus.SKIPPED]])(
    "rejects creating an approval with status %s",
    async (status) => {
      const error = await db
        .insert(approvals)
        .values({ messageId, status })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("New approvals must be created with status pending");
    },
  );

  test("allows creating an approval with the default pending status", async () => {
    const [row] = await db.insert(approvals).values({ messageId }).returning();

    expect(row?.status).toBe(ApprovalStatus.PENDING);
  });
});
