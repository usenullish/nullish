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

  describe("check_organization_immutable", () => {
    test("rejects changing organization_id once set", async () => {
      const otherOrganizationId = await createOrganization(db);

      const error = await db
        .update(batches)
        .set({ organizationId: otherOrganizationId })
        .where(eq(batches.id, batchId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("organization_id cannot be changed once set");
    });
  });

  describe("check_new_batch_is_draft", () => {
    test.each([BatchStatus.ISSUED, BatchStatus.PAID])(
      "rejects a batch created as %s",
      async (status) => {
        const error = await db
          .insert(batches)
          .values({
            organizationId,
            startOn: new Date("2026-02-01"),
            endOn: new Date("2026-02-28"),
            status,
          })
          .catch((e: unknown) => e);

        expect(causeMessage(error)).toContain("New batches must be created with status draft");
      },
    );
  });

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
    test("issues a batch whose payslips are issued or paid", async () => {
      const issuedPayslipId = await createBatchPayslip();
      const paidPayslipId = await createBatchPayslip();
      await setPayslipStatus({ payslipId: issuedPayslipId, status: PayslipStatus.ISSUED });
      await setPayslipStatus({ payslipId: paidPayslipId, status: PayslipStatus.ISSUED });
      await setPayslipStatus({ payslipId: paidPayslipId, status: PayslipStatus.PAID });

      const result = await setBatchStatus(BatchStatus.ISSUED);

      expect(Array.isArray(result) ? result[0]?.status : undefined).toBe(BatchStatus.ISSUED);
    });

    test("issues a batch whose payslips were issued in separate transactions", async () => {
      const firstPayslipId = await createBatchPayslip();
      const secondPayslipId = await createBatchPayslip();
      await setPayslipStatus({ payslipId: firstPayslipId, status: PayslipStatus.ISSUED });

      expect(causeMessage(await setBatchStatus(BatchStatus.ISSUED))).toContain(
        "cannot be issued while it has draft payslips",
      );

      await setPayslipStatus({ payslipId: secondPayslipId, status: PayslipStatus.ISSUED });

      const result = await setBatchStatus(BatchStatus.ISSUED);

      expect(Array.isArray(result) ? result[0]?.status : undefined).toBe(BatchStatus.ISSUED);
    });

    test("rejects issuing a batch with a draft payslip", async () => {
      await createBatchPayslip();

      expect(causeMessage(await setBatchStatus(BatchStatus.ISSUED))).toContain(
        "cannot be issued while it has draft payslips",
      );
    });

    test("rejects setting an issued batch back to draft", async () => {
      await setBatchStatus(BatchStatus.ISSUED);

      expect(causeMessage(await setBatchStatus(BatchStatus.DRAFT))).toContain(
        "Invalid batch status transition: issued -> draft",
      );
    });

    test("rejects paying a batch with an unpaid payslip", async () => {
      const paidPayslipId = await createBatchPayslip();
      const issuedPayslipId = await createBatchPayslip();
      await setPayslipStatus({ payslipId: paidPayslipId, status: PayslipStatus.ISSUED });
      await setPayslipStatus({ payslipId: issuedPayslipId, status: PayslipStatus.ISSUED });
      await setBatchStatus(BatchStatus.ISSUED);
      await setPayslipStatus({ payslipId: paidPayslipId, status: PayslipStatus.PAID });

      expect(causeMessage(await setBatchStatus(BatchStatus.PAID))).toContain(
        "cannot be paid while it has unpaid payslips",
      );
    });

    test("rejects paying a draft batch", async () => {
      expect(causeMessage(await setBatchStatus(BatchStatus.PAID))).toContain(
        "Invalid batch status transition: draft -> paid",
      );
    });

    test("rejects setting a paid batch back to issued", async () => {
      await setBatchStatus(BatchStatus.ISSUED);
      await setBatchStatus(BatchStatus.PAID);

      expect(causeMessage(await setBatchStatus(BatchStatus.ISSUED))).toContain(
        "Invalid batch status transition: paid -> issued",
      );
    });
  });

  describe("pay_batch", () => {
    const readBatchStatus = async () => {
      const [row] = await db.select().from(batches).where(eq(batches.id, batchId));
      return row?.status;
    };

    test("pays an issued batch when its last payslip is paid", async () => {
      const firstPayslipId = await createBatchPayslip();
      const secondPayslipId = await createBatchPayslip();
      await setPayslipStatus({ payslipId: firstPayslipId, status: PayslipStatus.ISSUED });
      await setPayslipStatus({ payslipId: secondPayslipId, status: PayslipStatus.ISSUED });
      await setBatchStatus(BatchStatus.ISSUED);

      await setPayslipStatus({ payslipId: firstPayslipId, status: PayslipStatus.PAID });
      await setPayslipStatus({ payslipId: secondPayslipId, status: PayslipStatus.PAID });

      expect(await readBatchStatus()).toBe(BatchStatus.PAID);
    });

    test("leaves the batch issued while a payslip is unpaid", async () => {
      const paidPayslipId = await createBatchPayslip();
      const issuedPayslipId = await createBatchPayslip();
      await setPayslipStatus({ payslipId: paidPayslipId, status: PayslipStatus.ISSUED });
      await setPayslipStatus({ payslipId: issuedPayslipId, status: PayslipStatus.ISSUED });
      await setBatchStatus(BatchStatus.ISSUED);

      await setPayslipStatus({ payslipId: paidPayslipId, status: PayslipStatus.PAID });

      expect(await readBatchStatus()).toBe(BatchStatus.ISSUED);
    });

    test("leaves a draft batch draft when its payslips are paid", async () => {
      const payslipId = await createBatchPayslip();
      await setPayslipStatus({ payslipId, status: PayslipStatus.ISSUED });

      await setPayslipStatus({ payslipId, status: PayslipStatus.PAID });

      expect(await readBatchStatus()).toBe(BatchStatus.DRAFT);
    });
  });
});
