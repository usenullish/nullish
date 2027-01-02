import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { ApprovalStatus } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { approvals, causeMessage, createApproval, resetDb, seedUsers } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const setStatus = (approvalId: string, status: ApprovalStatus) =>
  db.update(approvals).set({ status }).where(eq(approvals.id, approvalId)).returning();

describe("check_approval_status_transition", () => {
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

  test.each([[ApprovalStatus.GRANTED], [ApprovalStatus.DENIED], [ApprovalStatus.SKIPPED]])(
    "allows pending -> %s",
    async (status) => {
      const [row] = await setStatus(approvalId, status);

      expect(row?.status).toBe(status);
    },
  );

  test("rejects pending -> pending", async () => {
    const error = await setStatus(approvalId, ApprovalStatus.PENDING).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("Invalid approval status transition");
  });

  test.each([
    [ApprovalStatus.GRANTED, ApprovalStatus.PENDING],
    [ApprovalStatus.GRANTED, ApprovalStatus.GRANTED],
    [ApprovalStatus.GRANTED, ApprovalStatus.DENIED],
    [ApprovalStatus.GRANTED, ApprovalStatus.SKIPPED],
    [ApprovalStatus.DENIED, ApprovalStatus.PENDING],
    [ApprovalStatus.DENIED, ApprovalStatus.GRANTED],
    [ApprovalStatus.DENIED, ApprovalStatus.DENIED],
    [ApprovalStatus.DENIED, ApprovalStatus.SKIPPED],
    [ApprovalStatus.SKIPPED, ApprovalStatus.PENDING],
    [ApprovalStatus.SKIPPED, ApprovalStatus.GRANTED],
    [ApprovalStatus.SKIPPED, ApprovalStatus.DENIED],
    [ApprovalStatus.SKIPPED, ApprovalStatus.SKIPPED],
  ])("rejects %s -> %s", async (from, to) => {
    await setStatus(approvalId, from);

    const error = await setStatus(approvalId, to).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("Invalid approval status transition");

    const [row] = await db.select().from(approvals).where(eq(approvals.id, approvalId));
    expect(row?.status).toBe(from);
  });

  test("accepts only one of two different answers at the same time", async () => {
    const results = await Promise.allSettled([
      setStatus(approvalId, ApprovalStatus.GRANTED),
      setStatus(approvalId, ApprovalStatus.DENIED),
    ]);

    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  });

  test("accepts only one of two identical answers at the same time", async () => {
    const results = await Promise.allSettled([
      setStatus(approvalId, ApprovalStatus.GRANTED),
      setStatus(approvalId, ApprovalStatus.GRANTED),
    ]);

    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  });
});
