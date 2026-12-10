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
    const moveToFebruary = () =>
      db
        .update(batches)
        .set({ startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") })
        .where(eq(batches.id, batchId))
        .returning()
        .catch((e: unknown) => e);

    test("changes the dates of a batch without payslips", async () => {
      const result = await moveToFebruary();

      expect(Array.isArray(result) ? result[0]?.endOn : undefined).toEqual(new Date("2026-02-28"));
    });

    test("rejects changing the dates of a batch with payslips", async () => {
      await createBatchPayslip();

      expect(causeMessage(await moveToFebruary())).toContain("cannot change once it has payslips");
    });
  });

  describe("batches_calendar_month", () => {
    test("rejects a batch not starting on the first of a month", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2026-01-02"),
        endOn: new Date("2026-01-31"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("rejects a batch not ending on the last day of its month", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-02-28"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("accepts February", async () => {
      const id = await createBatch(db, organizationId, {
        startOn: new Date("2026-02-01"),
        endOn: new Date("2026-02-28"),
      });

      expect(id).toBeString();
    });

    test("accepts February of a leap year", async () => {
      const id = await createBatch(db, organizationId, {
        startOn: new Date("2028-02-01"),
        endOn: new Date("2028-02-29"),
      });

      expect(id).toBeString();
    });

    test("accepts a month of 30 days", async () => {
      const id = await createBatch(db, organizationId, {
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      expect(id).toBeString();
    });

    test("accepts a month of 31 days", async () => {
      const id = await createBatch(db, organizationId, {
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
      });

      expect(id).toBeString();
    });

    test("accepts December", async () => {
      const id = await createBatch(db, organizationId, {
        startOn: new Date("2026-12-01"),
        endOn: new Date("2026-12-31"),
      });

      expect(id).toBeString();
    });

    test("accepts January", async () => {
      const id = await createBatch(db, organizationId, {
        startOn: new Date("2027-01-01"),
        endOn: new Date("2027-01-31"),
      });

      expect(id).toBeString();
    });

    test("rejects February of a leap year ending on the 28th", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2028-02-01"),
        endOn: new Date("2028-02-28"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("rejects a month of 31 days ending on the 30th", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-30"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("rejects a month ending on the first of the next month", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-04-01"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("rejects a month of 30 days ending on the 1st of the next month", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-05-01"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("rejects a single day", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-01"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("rejects a batch over two months", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-04-30"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("rejects a batch over a year", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-12-31"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("rejects a batch starting on the last day of a month", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2026-03-31"),
        endOn: new Date("2026-04-30"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("rejects December ending in the next year", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2026-12-01"),
        endOn: new Date("2027-01-31"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("rejects a batch ending before it starts", async () => {
      const error = await createBatch(db, organizationId, {
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-02-28"),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("rejects moving a batch to dates that are not a calendar month", async () => {
      const error = await db
        .update(batches)
        .set({ endOn: new Date("2026-03-30") })
        .where(eq(batches.id, batchId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batches_calendar_month");
    });

    test("moves a batch to another calendar month", async () => {
      const [row] = await db
        .update(batches)
        .set({ startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") })
        .where(eq(batches.id, batchId))
        .returning();

      expect(row?.endOn).toEqual(new Date("2026-04-30"));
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
