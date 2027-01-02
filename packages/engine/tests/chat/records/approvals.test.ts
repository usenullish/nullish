import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { ApprovalStatus, CallerType } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { createApproval } from "../../../../db/tests/migrations/_test-utils";
import { DbApprovals } from "../../../src/chat/records/approvals";
import {
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("DbApprovals", () => {
  const store = DbApprovals.create({ db, userId: TEST_USER_ID });
  const otherStore = DbApprovals.create({ db, userId: TEST_OTHER_USER_ID });

  let approvalId: string;

  const findStatus = async () => {
    const found = await store.find({ pKey: approvalId });

    return found.status === "success" ? found.result?.status : undefined;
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
    approvalId = await createApproval(db);
  });

  describe("find", () => {
    test("returns an approval of the current user", async () => {
      expect(await store.find({ pKey: approvalId })).toMatchObject({
        status: "success",
        result: { id: approvalId, status: ApprovalStatus.PENDING, version: 1 },
      });
    });

    test.each([
      ["another user", otherStore, () => approvalId],
      ["an unknown id", store, () => TEST_MISSING_ID],
    ])("resolves to undefined for %s", async (_, approvals, id) => {
      expect(await approvals.find({ pKey: id() })).toEqual({
        status: "success",
        result: undefined,
      });
    });
  });

  describe("update", () => {
    test.each([ApprovalStatus.DENIED, ApprovalStatus.GRANTED])(
      "answers a pending approval with %s",
      async (status) => {
        const result = await store.update({ pKey: approvalId, values: { status, version: 1 } });

        expect(result).toMatchObject({ status: "success", result: { status, version: 2 } });
      },
    );

    test("refuses a second answer", async () => {
      await store.update({
        pKey: approvalId,
        values: { status: ApprovalStatus.DENIED, version: 1 },
      });

      const result = await store.update({
        pKey: approvalId,
        values: { status: ApprovalStatus.GRANTED, version: 2 },
      });

      expect(result.status).toBe("error");
      expect(await findStatus()).toBe(ApprovalStatus.DENIED);
    });

    test("refuses an outdated version", async () => {
      const result = await store.update({
        pKey: approvalId,
        values: { status: ApprovalStatus.DENIED, version: 2 },
      });

      expect(result.status).toBe("error");
      expect(await findStatus()).toBe(ApprovalStatus.PENDING);
    });

    test("refuses the answer of another user", async () => {
      const result = await otherStore.update({
        pKey: approvalId,
        values: { status: ApprovalStatus.GRANTED, version: 1 },
      });

      expect(result.status).toBe("error");
      expect(await findStatus()).toBe(ApprovalStatus.PENDING);
    });

    test("refuses the answer of the assistant", async () => {
      const result = await DbApprovals.create({
        db,
        userId: TEST_USER_ID,
        caller: { type: CallerType.ASSISTANT, approvalId },
      }).update({
        pKey: approvalId,
        values: { status: ApprovalStatus.GRANTED, version: 1 },
      });

      expect(result.status).toBe("error");
      expect(await findStatus()).toBe(ApprovalStatus.PENDING);
    });
  });
});
