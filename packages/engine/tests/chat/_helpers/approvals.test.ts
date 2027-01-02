import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { ApprovalStatus, DbSchema } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { createMessage } from "../../../../db/tests/migrations/_test-utils";
import { getApproval, insertApproval, updateApproval } from "../../../src/chat/_helpers/approvals";
import { resetDb, seedUsers, TEST_MISSING_ID } from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const approvals = DbSchema.Chat.Approvals.ApprovalsSchema;

describe("chat/_helpers/approvals", () => {
  let messageId: string;

  const insert = (id: string) => db.transaction((tx) => insertApproval({ tx, messageId: id }));

  const findApprovals = () => db.select().from(approvals).where(eq(approvals.messageId, messageId));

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

  describe("getApproval", () => {
    const get = (id: string) => db.transaction((tx) => getApproval({ tx, id }));

    test("returns the approval", async () => {
      const approval = await insert(messageId);

      expect(await get(approval.id)).toEqual(approval);
    });

    test("rejects an unknown approval", async () => {
      const error = await get(TEST_MISSING_ID).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(Error);
    });
  });

  describe("updateApproval", () => {
    const grant = ({ id, version }: { id: string; version: number }) =>
      db.transaction((tx) =>
        updateApproval({ tx, id, values: { status: ApprovalStatus.GRANTED, version } }),
      );

    test("updates only the approval", async () => {
      const other = await insert(await createMessage(db));
      const { id, version } = await insert(messageId);

      const updated = await grant({ id, version });

      expect(updated).toMatchObject({ id, status: ApprovalStatus.GRANTED, version: version + 1 });
      expect(await db.select().from(approvals).where(eq(approvals.id, other.id))).toEqual([other]);
    });

    test("rejects an outdated version", async () => {
      const { id } = await insert(messageId);

      const error = await grant({ id, version: 99 }).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(Error);
      expect(await findApprovals()).toMatchObject([{ status: ApprovalStatus.PENDING }]);
    });

    test("rejects an unknown approval", async () => {
      const error = await grant({ id: TEST_MISSING_ID, version: 1 }).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(Error);
    });
  });

  describe("insertApproval", () => {
    test("inserts a pending approval for the message", async () => {
      const approval = await insert(messageId);

      expect(approval).toMatchObject({ messageId, status: ApprovalStatus.PENDING });
      expect(await findApprovals()).toEqual([approval]);
    });

    test("rejects a second approval for the same message", async () => {
      await insert(messageId);

      const error = await insert(messageId).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(Error);
      expect(await findApprovals()).toHaveLength(1);
    });

    test("rejects an approval for a message that does not exist", async () => {
      const error = await insert(TEST_MISSING_ID).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(Error);
    });
  });
});
