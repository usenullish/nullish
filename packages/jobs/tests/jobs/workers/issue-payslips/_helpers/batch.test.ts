import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { envDbUrl } from "@usenullish/nullish-env";
import { BatchStatus, DbSchema } from "@usenullish/nullish-schema/db";
import {
  createBatch,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  resetDb,
  seedUser,
} from "../../../../_test-utils";
import { closeBatch } from "../../../../../src/jobs/workers/issue-payslips/_helpers/batch";
import { issuePayslips } from "../../../../../src/jobs/workers/issue-payslips/_helpers/payslips";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const batches = DbSchema.Payroll.Batches.BatchesSchema;

describe("batch helpers", () => {
  let organizationId: string;
  let batchId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
    batchId = await createBatch({ db, organizationId });
  });

  const draftPayslip = async ({
    id = batchId,
    startOn = new Date("2026-03-01"),
    endOn = new Date("2026-03-31"),
  }: { id?: string; startOn?: Date; endOn?: Date } = {}): Promise<string> => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId, positionId } = await createEmployment({
      db,
      organizationId,
      employeeId,
    });
    return await createPayslip({
      db,
      organizationId,
      batchId: id,
      employmentId,
      positionId,
      startOn,
      endOn,
    });
  };

  const statusOfBatch = async (id: string) => {
    const [row] = await db
      .select({ status: batches.status })
      .from(batches)
      .where(eq(batches.id, id));
    return row?.status;
  };

  describe("closeBatch", () => {
    test("closes the batch once its payslips are issued", async () => {
      await draftPayslip();
      await db.transaction((tx) => issuePayslips({ tx, batchId }));

      await db.transaction((tx) => closeBatch({ tx, batchId }));

      expect(await statusOfBatch(batchId)).toBe(BatchStatus.CLOSED);
    });

    test("closes a batch without payslip", async () => {
      await db.transaction((tx) => closeBatch({ tx, batchId }));

      expect(await statusOfBatch(batchId)).toBe(BatchStatus.CLOSED);
    });

    test("cannot close a batch with a draft payslip", async () => {
      await draftPayslip();

      await expect(db.transaction((tx) => closeBatch({ tx, batchId }))).rejects.toThrow();

      expect(await statusOfBatch(batchId)).toBe(BatchStatus.OPEN);
    });

    test("leaves the other batches open", async () => {
      const otherBatchId = await createBatch({
        db,
        organizationId,
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      await db.transaction((tx) => closeBatch({ tx, batchId }));

      expect(await statusOfBatch(otherBatchId)).toBe(BatchStatus.OPEN);
    });

    test("throws for an unknown batch", async () => {
      await expect(
        db.transaction((tx) => closeBatch({ tx, batchId: crypto.randomUUID() })),
      ).rejects.toThrow();
    });
  });
});
