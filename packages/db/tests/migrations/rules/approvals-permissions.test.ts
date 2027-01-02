import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import type { Nullable } from "@usenullish/nullish-common";
import { ApprovalStatus } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  approvals,
  causeMessage,
  createApproval,
  createMessage,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const asUser = <T>({
  userId,
  caller = "user",
  fn,
}: {
  userId: Nullable<string>;
  caller?: Nullable<string>;
  fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>;
}): Promise<T> =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    await tx.execute(sql`SELECT auth.set_current_caller(${caller})`);
    return await fn(tx);
  });

const readAs = ({
  userId,
  caller,
  approvalId,
}: {
  userId: Nullable<string>;
  caller?: Nullable<string>;
  approvalId: string;
}) =>
  asUser({
    userId,
    caller,
    fn: (tx) => tx.select().from(approvals).where(eq(approvals.id, approvalId)),
  });

const answerAs = ({
  userId,
  caller,
  approvalId,
  status,
}: {
  userId: Nullable<string>;
  caller?: Nullable<string>;
  approvalId: string;
  status: ApprovalStatus;
}) =>
  asUser({
    userId,
    caller,
    fn: (tx) =>
      tx.update(approvals).set({ status }).where(eq(approvals.id, approvalId)).returning(),
  });

const insertAs = ({
  userId,
  caller,
  messageId,
}: {
  userId: Nullable<string>;
  caller?: Nullable<string>;
  messageId: string;
}) =>
  asUser({
    userId,
    caller,
    fn: (tx) => tx.insert(approvals).values({ messageId }).returning(),
  });

const deleteAs = ({ userId, approvalId }: { userId: Nullable<string>; approvalId: string }) =>
  asUser({
    userId,
    fn: (tx) => tx.delete(approvals).where(eq(approvals.id, approvalId)).returning(),
  });

const statusOf = async (approvalId: string) => {
  const [row] = await db.select().from(approvals).where(eq(approvals.id, approvalId));
  return row?.status;
};

describe("approvals permissions", () => {
  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("the owner of the conversation", () => {
    let approvalId: string;

    beforeEach(async () => {
      approvalId = await createApproval(db);
    });

    test("reads the approval", async () => {
      expect(await readAs({ userId: TEST_USER_ID, approvalId })).toHaveLength(1);
    });

    test("creates an approval", async () => {
      const messageId = await createMessage(db);

      const [row] = await insertAs({ userId: TEST_USER_ID, messageId });

      expect(row?.messageId).toBe(messageId);
      expect(row?.status).toBe(ApprovalStatus.PENDING);
    });

    test.each([[ApprovalStatus.GRANTED], [ApprovalStatus.DENIED]])(
      "answers the approval with %s",
      async (status) => {
        const rows = await answerAs({ userId: TEST_USER_ID, approvalId, status });

        expect(rows).toHaveLength(1);
        expect(await statusOf(approvalId)).toBe(status);
      },
    );

    test("cannot delete a pending approval", async () => {
      const rows = await deleteAs({ userId: TEST_USER_ID, approvalId });

      expect(rows).toHaveLength(0);
      expect(await statusOf(approvalId)).toBe(ApprovalStatus.PENDING);
    });

    test.each([[ApprovalStatus.GRANTED], [ApprovalStatus.DENIED]])(
      "cannot delete an approval already %s",
      async (status) => {
        await db.update(approvals).set({ status }).where(eq(approvals.id, approvalId));

        const rows = await deleteAs({ userId: TEST_USER_ID, approvalId });

        expect(rows).toHaveLength(0);
        expect(await statusOf(approvalId)).toBe(status);
      },
    );
  });

  describe("the assistant", () => {
    const caller = "assistant";

    test("reads the approval", async () => {
      const approvalId = await createApproval(db);

      expect(await readAs({ userId: TEST_USER_ID, caller, approvalId })).toHaveLength(1);
    });

    test("creates an approval", async () => {
      const messageId = await createMessage(db);

      const [row] = await insertAs({ userId: TEST_USER_ID, caller, messageId });

      expect(row?.messageId).toBe(messageId);
      expect(row?.status).toBe(ApprovalStatus.PENDING);
    });

    test.each([[ApprovalStatus.GRANTED], [ApprovalStatus.DENIED]])(
      "cannot answer the approval with %s",
      async (status) => {
        const approvalId = await createApproval(db);

        const rows = await answerAs({ userId: TEST_USER_ID, caller, approvalId, status });

        expect(rows).toHaveLength(0);
        expect(await statusOf(approvalId)).toBe(ApprovalStatus.PENDING);
      },
    );
  });

  describe("a missing caller", () => {
    test.each([[ApprovalStatus.GRANTED], [ApprovalStatus.DENIED]])(
      "cannot answer the approval with %s",
      async (status) => {
        const approvalId = await createApproval(db);

        const rows = await answerAs({ userId: TEST_USER_ID, caller: null, approvalId, status });

        expect(rows).toHaveLength(0);
        expect(await statusOf(approvalId)).toBe(ApprovalStatus.PENDING);
      },
    );
  });

  describe.each([
    ["another user", TEST_OTHER_USER_ID],
    ["nobody", null],
  ])("%s", (_, userId) => {
    let approvalId: string;

    beforeEach(async () => {
      approvalId = await createApproval(db);
    });

    test("does not see the approval", async () => {
      expect(await readAs({ userId, approvalId })).toHaveLength(0);
    });

    test("cannot create an approval", async () => {
      const messageId = await createMessage(db);

      const error = await insertAs({ userId, messageId }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("row-level security policy");
    });

    test.each([[ApprovalStatus.GRANTED], [ApprovalStatus.DENIED]])(
      "cannot answer the approval with %s",
      async (status) => {
        const rows = await answerAs({ userId, approvalId, status });

        expect(rows).toHaveLength(0);
        expect(await statusOf(approvalId)).toBe(ApprovalStatus.PENDING);
      },
    );

    test("cannot delete the approval", async () => {
      const rows = await deleteAs({ userId, approvalId });

      expect(rows).toHaveLength(0);
      expect(await statusOf(approvalId)).toBe(ApprovalStatus.PENDING);
    });
  });

  describe("in the conversation of an organization", () => {
    let organizationId: string;

    beforeEach(async () => {
      organizationId = await createOrganization(db);
    });

    test("a member answers their approval", async () => {
      const approvalId = await createApproval(db, { organizationId });

      const rows = await answerAs({
        userId: TEST_USER_ID,
        approvalId,
        status: ApprovalStatus.GRANTED,
      });

      expect(rows).toHaveLength(1);
    });

    test("a member does not see the approval of another user", async () => {
      const approvalId = await createApproval(db, { userId: TEST_OTHER_USER_ID, organizationId });

      expect(await readAs({ userId: TEST_USER_ID, approvalId })).toHaveLength(0);
    });

    test("a user who is not a member cannot answer their own approval", async () => {
      const approvalId = await createApproval(db, { userId: TEST_OTHER_USER_ID, organizationId });

      const rows = await answerAs({
        userId: TEST_OTHER_USER_ID,
        approvalId,
        status: ApprovalStatus.GRANTED,
      });

      expect(rows).toHaveLength(0);
      expect(await statusOf(approvalId)).toBe(ApprovalStatus.PENDING);
    });
  });
});
