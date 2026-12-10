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

describe("batches", () => {
  let organizationId: string;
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
    batchId = await createBatch(db, organizationId);
  });

  const createBatchPayslip = async () =>
    createPayslip(
      db,
      organizationId,
      await createEmployment(db, organizationId, await createEmployee(db, organizationId)),
      { batchId },
    );

  const setPayslipStatus = ({ payslipId, status }: { payslipId: string; status: PayslipStatus }) =>
    db.update(payslips).set({ status }).where(eq(payslips.id, payslipId));

  const setBatchStatus = (status: BatchStatus) =>
    db
      .update(batches)
      .set({ status })
      .where(eq(batches.id, batchId))
      .returning()
      .catch((e: unknown) => e);

  describe("check_batches_dates", () => {
    const moveEndOn = () =>
      db
        .update(batches)
        .set({ endOn: new Date("2026-02-28") })
        .where(eq(batches.id, batchId))
        .returning()
        .catch((e: unknown) => e);

    test("changes the dates of a batch without payslips", async () => {
      const result = await moveEndOn();

      expect(Array.isArray(result) ? result[0]?.endOn : undefined).toEqual(new Date("2026-02-28"));
    });

    test("rejects changing the dates of a batch with payslips", async () => {
      await createBatchPayslip();

      expect(causeMessage(await moveEndOn())).toContain("cannot change once it has payslips");
    });
  });

  describe("check_batches_status", () => {
    test("closes a batch whose payslips are issued or paid", async () => {
      const issuedPayslipId = await createBatchPayslip();
      const paidPayslipId = await createBatchPayslip();
      await setPayslipStatus({ payslipId: issuedPayslipId, status: PayslipStatus.ISSUED });
      await setPayslipStatus({ payslipId: paidPayslipId, status: PayslipStatus.ISSUED });
      await setPayslipStatus({ payslipId: paidPayslipId, status: PayslipStatus.PAID });

      const result = await setBatchStatus(BatchStatus.CLOSED);

      expect(Array.isArray(result) ? result[0]?.status : undefined).toBe(BatchStatus.CLOSED);
    });

    test("closes a batch whose payslips were issued in separate transactions", async () => {
      const firstPayslipId = await createBatchPayslip();
      const secondPayslipId = await createBatchPayslip();
      await setPayslipStatus({ payslipId: firstPayslipId, status: PayslipStatus.ISSUED });

      expect(causeMessage(await setBatchStatus(BatchStatus.CLOSED))).toContain(
        "cannot be closed while it has draft payslips",
      );

      await setPayslipStatus({ payslipId: secondPayslipId, status: PayslipStatus.ISSUED });

      const result = await setBatchStatus(BatchStatus.CLOSED);

      expect(Array.isArray(result) ? result[0]?.status : undefined).toBe(BatchStatus.CLOSED);
    });

    test("rejects closing a batch with a draft payslip", async () => {
      await createBatchPayslip();

      expect(causeMessage(await setBatchStatus(BatchStatus.CLOSED))).toContain(
        "cannot be closed while it has draft payslips",
      );
    });

    test("rejects opening a closed batch again", async () => {
      await setBatchStatus(BatchStatus.CLOSED);

      expect(causeMessage(await setBatchStatus(BatchStatus.OPEN))).toContain(
        "is closed and cannot open again",
      );
    });
  });
});
