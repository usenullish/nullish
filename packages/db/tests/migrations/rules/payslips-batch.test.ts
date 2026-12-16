import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { BatchStatus, PayslipStatus } from "@usenullish/nullish-schema/db";
import {
  batches,
  causeMessage,
  createBatch,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  payslips,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payslips batch", () => {
  let organizationId: string;
  let employmentId: string;
  let batchId: string;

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
    employmentId = await createEmployment(
      db,
      organizationId,
      await createEmployee(db, organizationId),
    );
    batchId = await createBatch(db, organizationId);
  });

  const issueBatch = (id: string) =>
    db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, id));

  describe("check_payslips_batch", () => {
    test("accepts a payslip within the dates of its batch", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId, {
        batchId,
        startOn: new Date("2026-01-15"),
        endOn: new Date("2026-01-31"),
      });

      const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));

      expect(row?.batchId).toBe(batchId);
    });

    test("rejects a payslip starting before its batch", async () => {
      const error = await createPayslip(db, organizationId, employmentId, {
        batchId,
        startOn: new Date("2025-12-31"),
        endOn: new Date("2026-01-31"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("must lie within the dates of its batch");
    });

    test("rejects a payslip ending after its batch", async () => {
      const error = await createPayslip(db, organizationId, employmentId, {
        batchId,
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-02-01"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("must lie within the dates of its batch");
    });

    test("rejects moving the dates of a payslip outside its batch", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId, { batchId });

      const error = await db
        .update(payslips)
        .set({ endOn: new Date("2026-02-15") })
        .where(eq(payslips.id, payslipId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("must lie within the dates of its batch");
    });

    test("rejects a batch of another organization", async () => {
      const otherBatchId = await createBatch(db, await createOrganization(db));

      const error = await createPayslip(db, organizationId, employmentId, {
        batchId: otherBatchId,
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.batches",
      );
    });
  });

  describe("check_payslips_batch_open", () => {
    test("rejects a payslip in an issued batch", async () => {
      await issueBatch(batchId);

      const error = await createPayslip(db, organizationId, employmentId, { batchId }).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain("is not a draft and takes no new payslip");
    });

    test("rejects moving a payslip into an issued batch", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId, { batchId });
      const issuedBatchId = await createBatch(db, organizationId);
      await issueBatch(issuedBatchId);

      const error = await db
        .update(payslips)
        .set({ batchId: issuedBatchId })
        .where(eq(payslips.id, payslipId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("is not a draft and takes no new payslip");
    });

    test("accepts a payslip in a draft batch whose other payslips are issued", async () => {
      const issuedPayslipId = await createPayslip(db, organizationId, employmentId, { batchId });
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.id, issuedPayslipId));
      const otherEmploymentId = await createEmployment(
        db,
        organizationId,
        await createEmployee(db, organizationId),
      );

      const payslipId = await createPayslip(db, organizationId, otherEmploymentId, { batchId });

      const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));

      expect(row?.status).toBe(PayslipStatus.DRAFT);
    });
  });
});
