import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  BatchStatus,
  CivilStatus,
  DbSchema,
  LegalSex,
  PayslipStatus,
} from "@usenullish/nullish-schema/db";
import { EngineError } from "../../../src/errors";
import {
  CarryOverPayslipsService,
  type CarryOverPayslipsServiceArgs,
} from "../../../src/payroll/services/payslips.carry-over";
import { PayPayslipService } from "../../../src/payroll/services/payslip.pay";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
const journalEntries = DbSchema.Ledger.Journal.JournalEntriesSchema;
const salaryCertificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

describe("payroll/services/payslips.carry-over", () => {
  let orgId: string;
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
    orgId = await createOrganization(db, TEST_USER_ID);

    await db.insert(periods).values({
      organizationId: orgId,
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });

    batchId = await createBatch();
  });

  const createBatch = async (): Promise<string> => {
    const [batch] = await db
      .insert(batches)
      .values({ organizationId: orgId, ...march })
      .returning();
    assertNonNullish(batch);
    return batch.id;
  };

  const createDraftPayslip = async (id: string = batchId): Promise<string> => {
    const [employee] = await db
      .insert(employees)
      .values({
        organizationId: orgId,
        lastName: "Muster",
        firstName: "Anne",
        legalSex: LegalSex.FEMALE,
        bornOn: new Date("1990-01-01"),
        nationality: "CH",
        civilStatus: CivilStatus.SINGLE,
        postalCode: "3000",
        city: "Bern",
        country: "CH",
        language: "de",
      })
      .returning();
    assertNonNullish(employee);

    const employmentId = await insertEmployment({
      db,
      organizationId: orgId,
      employeeId: employee.id,
      startOn: new Date("2024-01-01"),
      workingScheduleId: await workingScheduleIdOf(db, orgId),
    });

    const [position] = await db
      .select()
      .from(positions)
      .where(eq(positions.employmentId, employmentId));
    assertNonNullish(position);

    const [payslip] = await db
      .insert(payslips)
      .values({
        organizationId: orgId,
        batchId: id,
        employmentId,
        positionId: position.id,
        ...march,
        currency: "CHF",
        exchangeRate: 1,
      })
      .returning();
    assertNonNullish(payslip);

    const [wageType] = await db
      .select({ id: wageTypes.id })
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, orgId), eq(wageTypes.code, "1000")));
    assertNonNullish(wageType);

    await db.insert(lines).values({
      organizationId: orgId,
      payslipId: payslip.id,
      wageTypeId: wageType.id,
      quantity: 1,
      unitPrice: 600000n,
    });

    return payslip.id;
  };

  const carryOver = ({
    userId = TEST_USER_ID,
    ...args
  }: {
    payslipIds: string[];
    status: PayslipStatus.ISSUED | PayslipStatus.PAID;
    userId?: string;
  }) =>
    CarryOverPayslipsService.create({
      db: db as unknown as CarryOverPayslipsServiceArgs["db"],
      userId,
      batchId,
    }).carryOver(args);

  const batchStatus = async () => {
    const [batch] = await db.select().from(batches).where(eq(batches.id, batchId));
    return batch?.status;
  };

  const payslipStatus = async (id: string) => {
    const [payslip] = await db.select().from(payslips).where(eq(payslips.id, id));
    return payslip?.status;
  };

  const journalOfOrganization = () =>
    db.select().from(journalEntries).where(eq(journalEntries.organizationId, orgId));

  test("pays the given payslips and keeps the others as drafts", async () => {
    const checked = await createDraftPayslip();
    const unchecked = await createDraftPayslip();

    const result = await carryOver({ payslipIds: [checked], status: PayslipStatus.PAID });

    expect(result).toMatchObject({ status: "success", result: { status: BatchStatus.DRAFT } });
    expect(await payslipStatus(checked)).toBe(PayslipStatus.PAID);
    expect(await payslipStatus(unchecked)).toBe(PayslipStatus.DRAFT);
  });

  test("issues the given payslips and keeps the others as drafts", async () => {
    const checked = await createDraftPayslip();
    const unchecked = await createDraftPayslip();

    const result = await carryOver({ payslipIds: [checked], status: PayslipStatus.ISSUED });

    expect(result).toMatchObject({ status: "success", result: { status: BatchStatus.DRAFT } });
    expect(await payslipStatus(checked)).toBe(PayslipStatus.ISSUED);
    expect(await payslipStatus(unchecked)).toBe(PayslipStatus.DRAFT);
  });

  test("pays the batch once its last payslip is paid", async () => {
    const first = await createDraftPayslip();
    const second = await createDraftPayslip();
    await carryOver({ payslipIds: [first], status: PayslipStatus.PAID });

    const result = await carryOver({ payslipIds: [second], status: PayslipStatus.PAID });

    expect(result).toMatchObject({
      status: "success",
      result: { id: batchId, status: BatchStatus.PAID },
    });
  });

  test("issues the batch without any draft left while a payslip is still to pay", async () => {
    const paid = await createDraftPayslip();
    const unpaid = await createDraftPayslip();
    await carryOver({ payslipIds: [unpaid], status: PayslipStatus.ISSUED });

    const result = await carryOver({ payslipIds: [paid], status: PayslipStatus.PAID });

    expect(result).toMatchObject({ status: "success", result: { status: BatchStatus.ISSUED } });
    expect(await payslipStatus(paid)).toBe(PayslipStatus.PAID);
    expect(await payslipStatus(unpaid)).toBe(PayslipStatus.ISSUED);
  });

  test("books nothing", async () => {
    const paid = await createDraftPayslip();
    const unpaid = await createDraftPayslip();

    await carryOver({ payslipIds: [paid], status: PayslipStatus.PAID });
    await carryOver({ payslipIds: [unpaid], status: PayslipStatus.ISSUED });

    expect(await journalOfOrganization()).toEqual([]);
  });

  test("creates the salary certificates of the given payslips", async () => {
    const payslipId = await createDraftPayslip();
    await createDraftPayslip();

    await carryOver({ payslipIds: [payslipId], status: PayslipStatus.PAID });

    expect(
      await db
        .select({ year: salaryCertificates.year })
        .from(salaryCertificates)
        .where(eq(salaryCertificates.organizationId, orgId)),
    ).toEqual([{ year: 2026 }]);
  });

  test("books the payment of an issued payslip paid afterwards", async () => {
    const payslipId = await createDraftPayslip();
    await carryOver({ payslipIds: [payslipId], status: PayslipStatus.ISSUED });

    const result = await PayPayslipService.create({
      db: db as unknown as CarryOverPayslipsServiceArgs["db"],
      userId: TEST_USER_ID,
      payslipId,
    }).pay({ currency: "CHF", exchangeRate: 1, validOn: new Date("2026-03-25") });

    expect(result.status).toBe("success");
    expect(await journalOfOrganization()).toHaveLength(1);
    expect(await batchStatus()).toBe(BatchStatus.PAID);
  });

  test("changes nothing with a payslip of another batch", async () => {
    const payslipId = await createDraftPayslip();
    const other = await createDraftPayslip(await createBatch());

    const result = await carryOver({ payslipIds: [payslipId, other], status: PayslipStatus.PAID });

    expect(result.status === "error" && result.err).toBeInstanceOf(EngineError);
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.DRAFT);
    expect(await payslipStatus(other)).toBe(PayslipStatus.DRAFT);
  });

  test("changes nothing with a payslip that is not a draft", async () => {
    const issued = await createDraftPayslip();
    const draft = await createDraftPayslip();
    await carryOver({ payslipIds: [issued], status: PayslipStatus.ISSUED });

    const result = await carryOver({ payslipIds: [issued, draft], status: PayslipStatus.PAID });

    expect(result.status === "error" && result.err).toBeInstanceOf(EngineError);
    expect(await payslipStatus(issued)).toBe(PayslipStatus.ISSUED);
    expect(await payslipStatus(draft)).toBe(PayslipStatus.DRAFT);
  });

  test("returns an EngineError for a batch that is not a draft", async () => {
    const payslipId = await createDraftPayslip();
    await carryOver({ payslipIds: [payslipId], status: PayslipStatus.ISSUED });

    const result = await carryOver({ payslipIds: [payslipId], status: PayslipStatus.PAID });

    expect(result.status === "error" && result.err).toBeInstanceOf(EngineError);
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.ISSUED);
  });

  test("rejects an empty selection and the same payslip twice", async () => {
    const payslipId = await createDraftPayslip();

    const empty = await carryOver({ payslipIds: [], status: PayslipStatus.PAID });
    const twice = await carryOver({
      payslipIds: [payslipId, payslipId],
      status: PayslipStatus.PAID,
    });

    expect(empty.status).toBe("error");
    expect(twice.status).toBe("error");
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.DRAFT);
  });

  test("returns an error for a user who is not a member of the organization", async () => {
    const payslipId = await createDraftPayslip();

    const result = await carryOver({
      payslipIds: [payslipId],
      status: PayslipStatus.PAID,
      userId: TEST_OTHER_USER_ID,
    });

    expect(result.status).toBe("error");
    expect(await payslipStatus(payslipId)).toBe(PayslipStatus.DRAFT);
  });
});
