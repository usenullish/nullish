import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq, inArray } from "drizzle-orm";
import { envDbUrl } from "@usenullish/nullish-env";
import { BatchStatus, DbSchema, PayslipStatus } from "@usenullish/nullish-schema/db";
import {
  createBatch,
  createEmployee,
  createEmployment,
  createOrganization,
  createWage,
  resetDb,
  seedUser,
  TEST_USER_ID,
  wageTypeIdByCode,
} from "../../../_test-utils";
import { DraftPayslipsWorker } from "../../../../src/jobs/workers/draft-payslips/worker";
import { IssuePayslipsWorker } from "../../../../src/jobs/workers/issue-payslips/worker";
import { PayPayslipsWorker } from "../../../../src/jobs/workers/pay-payslips/worker";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const journalEntries = DbSchema.Ledger.Journal.JournalEntriesSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipJournalEntries = DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema;

describe("PayPayslipsWorker", () => {
  let organizationId: string;
  let batchId: string;
  let payslipIds: string[];

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  const hire = async () => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId } = await createEmployment({ db, organizationId, employeeId });
    await createWage({
      db,
      organizationId,
      employmentId,
      wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1000" }),
    });
  };

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
    await db.insert(periods).values({
      organizationId,
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });
    batchId = await createBatch({ db, organizationId });

    await hire();
    await hire();

    await DraftPayslipsWorker.create({
      db,
      payload: { userId: TEST_USER_ID, batchId, exchangeRates: [] },
    }).draft();

    await IssuePayslipsWorker.create({ db, payload: { userId: TEST_USER_ID, batchId } }).issue();

    const rows = await db
      .select({ id: payslips.id })
      .from(payslips)
      .where(eq(payslips.batchId, batchId));
    payslipIds = rows.map(({ id }) => id);
  });

  const pay = (ids: string[] = payslipIds) =>
    PayPayslipsWorker.create({
      db,
      payload: {
        userId: TEST_USER_ID,
        batchId,
        payslipIds: ids,
        currency: "CHF",
        exchangeRate: 1,
        validOn: "2026-03-25",
        bankRelationId: null,
      },
    }).pay();

  const payslipStatuses = async () => {
    const rows = await db
      .select({ status: payslips.status })
      .from(payslips)
      .where(eq(payslips.batchId, batchId));
    return rows.map(({ status }) => status);
  };

  const paymentEntries = () =>
    db
      .select({ validOn: journalEntries.validOn })
      .from(payslipJournalEntries)
      .innerJoin(journalEntries, eq(journalEntries.id, payslipJournalEntries.journalEntryId))
      .where(inArray(payslipJournalEntries.payslipId, payslipIds));

  test("pays every payslip", async () => {
    const result = await pay();

    expect(result.status).toBe("success");
    expect(await payslipStatuses()).toEqual([PayslipStatus.PAID, PayslipStatus.PAID]);
  });

  test("books one payment entry per payslip on the date of the payment", async () => {
    await pay();

    expect(await paymentEntries()).toEqual([
      { validOn: new Date("2026-03-25") },
      { validOn: new Date("2026-03-25") },
    ]);
  });

  test("sets the batch to paid once all its payslips are paid", async () => {
    await pay();

    const [batch] = await db.select().from(batches).where(eq(batches.id, batchId));
    expect(batch?.status).toBe(BatchStatus.PAID);
  });

  test("pays none of the payslips when one of them cannot be paid", async () => {
    const [paidId] = payslipIds;

    if (paidId === undefined) {
      expect(true).toBeFalse();
      return;
    }

    await db.update(payslips).set({ status: PayslipStatus.PAID }).where(eq(payslips.id, paidId));

    const result = await pay();

    expect(result.status).toBe("error");
    expect(await paymentEntries()).toEqual([]);
    expect((await payslipStatuses()).sort()).toEqual([PayslipStatus.ISSUED, PayslipStatus.PAID]);
  });
});
