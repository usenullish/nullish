import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { ApprovalStatus } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { approvals, causeMessage, createApproval, resetDb, seedUsers } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("core.assert_and_apply_audit_fields on chat.approvals", () => {
  let approvalId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    approvalId = await createApproval(db);
  });

  test("increments version and bumps updated_at on an update", async () => {
    const [before] = await db.select().from(approvals).where(eq(approvals.id, approvalId));

    const [after] = await db
      .update(approvals)
      .set({ status: ApprovalStatus.GRANTED })
      .where(eq(approvals.id, approvalId))
      .returning();

    expect(after?.version).toBe((before?.version ?? 0) + 1);
    expect(after?.updatedAt.getTime()).toBeGreaterThanOrEqual(before?.updatedAt.getTime() ?? 0);
  });

  test("rejects an update that sends back a stale version", async () => {
    await db
      .update(approvals)
      .set({ status: ApprovalStatus.GRANTED })
      .where(eq(approvals.id, approvalId));

    const error = await db
      .update(approvals)
      .set({ status: ApprovalStatus.GRANTED, version: 1 })
      .where(eq(approvals.id, approvalId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("was modified concurrently");
  });
});
