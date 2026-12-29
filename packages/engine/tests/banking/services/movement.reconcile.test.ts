import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  AccountType,
  BankMovementStatus,
  CivilStatus,
  DbSchema,
  InvoiceStatus,
  LegalSex,
  PayslipStatus,
} from "@usenullish/nullish-schema/db";
import type { Services } from "@usenullish/nullish-schema/services";
import { envDbUrl } from "@usenullish/nullish-env";
import { ReconcileMovementService } from "../../../src/banking/services/movement.reconcile";
import { OpenInvoiceService } from "../../../src/billing/services/invoices/invoice.open";
import type { InvoiceServiceArgs } from "../../../src/billing/services/invoices/_invoice";
import {
  changesDuring,
  TEST_USER_ID,
  createBankRelation,
  createBankStatement,
  createClient,
  createDraftInvoice,
  createLine,
  createOrganization,
  insertEmployment,
  leafAccountId,
  randomDedupeHash,
  resetDb,
  seedUsers,
  workingScheduleIdOf,
} from "../../_test-utils";

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const invoices = DbSchema.Billing.Invoices.InvoicesSchema;
const movements = DbSchema.Banking.Movements.MovementsSchema;
const movementJournalEntries = DbSchema.Banking.MovementJournal.MovementJournalEntriesSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("ReconcileMovementService", () => {
  let orgId: string;
  let clientId: string;
  let bankRelationId: string;
  let statementId: string;
  let incomeAccountId: string;

  const reconcile = ({
    movementId,
    args,
  }: {
    movementId: string;
    args: Services["Banking"]["ReconcileMovement"]["Args"];
  }) => ReconcileMovementService.create({ db, userId: TEST_USER_ID, movementId }).reconcile(args);

  const createMovement = async ({
    amount,
    currency = "CHF",
  }: {
    amount: bigint;
    currency?: string;
  }): Promise<string> => {
    const [row] = await db
      .insert(movements)
      .values({
        organizationId: orgId,
        bankRelationId,
        statementId,
        bankReference: crypto.randomUUID(),
        dedupeHash: randomDedupeHash(),
        bookedOn: new Date("2026-10-05"),
        amount,
        currency,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const openInvoice = async (): Promise<string> => {
    const invoiceId = await createDraftInvoice(db, { organizationId: orgId, clientId });
    await createLine(db, invoiceId, "Item line", { unitPrice: 1000n });

    const result = await OpenInvoiceService.create({
      db: db as unknown as InvoiceServiceArgs["db"],
      userId: TEST_USER_ID,
      invoiceId: invoiceId as InvoiceServiceArgs["invoiceId"],
    }).open();
    if (result.status !== "success") {
      throw new Error(`Failed to open invoice ${invoiceId} for test setup`);
    }

    return invoiceId;
  };

  const createIssuedPayslip = async (): Promise<string> => {
    const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

    const [batch] = await db
      .insert(batches)
      .values({ organizationId: orgId, ...march })
      .returning();
    assertNonNullish(batch);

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
        batchId: batch.id,
        employmentId,
        positionId: position.id,
        ...march,
        currency: "CHF",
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

    await db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, payslip.id));

    return payslip.id;
  };

  const loadMovementStatus = async (movementId: string): Promise<string> => {
    const [row] = await db.select().from(movements).where(eq(movements.id, movementId));
    assertNonNullish(row);
    return row.status;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    await db.insert(periods).values({
      organizationId: orgId,
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });
    clientId = await createClient(db, orgId);

    bankRelationId = await createBankRelation(db, orgId);
    statementId = await createBankStatement(db, { organizationId: orgId, bankRelationId });

    incomeAccountId = await leafAccountId(db, orgId, AccountType.INCOME);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("invoice", () => {
    test("pays the invoice with the movement and returns the reconciled movement", async () => {
      const invoiceId = await openInvoice();
      const movementId = await createMovement({ amount: 1000n });

      const result = await reconcile({ movementId, args: { type: "invoice", invoiceId } });

      expect(result.status).toBe("success");
      if (result.status !== "success") return;
      expect(result.result.id).toBe(movementId);
      expect(result.result.status).toBe(BankMovementStatus.RECONCILED);

      const [invoice] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
      expect(invoice?.status).toBe(InvoiceStatus.PAID);
    });

    test("returns an error Result when the invoice cannot be paid", async () => {
      const invoiceId = await createDraftInvoice(db, { organizationId: orgId, clientId });
      const movementId = await createMovement({ amount: 1000n });

      const result = await reconcile({ movementId, args: { type: "invoice", invoiceId } });

      expect(result.status).toBe("error");
      expect(await loadMovementStatus(movementId)).toBe(BankMovementStatus.UNRECONCILED);
    });
  });

  describe("payslip", () => {
    test("pays the payslip with the movement and returns the reconciled movement", async () => {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: -600000n });

      const result = await reconcile({ movementId, args: { type: "payslip", payslipId } });

      expect(result.status).toBe("success");
      if (result.status !== "success") return;
      expect(result.result.id).toBe(movementId);
      expect(result.result.status).toBe(BankMovementStatus.RECONCILED);

      const [payslip] = await db.select().from(payslips).where(eq(payslips.id, payslipId));
      expect(payslip?.status).toBe(PayslipStatus.PAID);
    });

    test("returns an error Result when the payslip cannot be paid", async () => {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: -500000n });

      const result = await reconcile({ movementId, args: { type: "payslip", payslipId } });

      expect(result.status).toBe("error");
      expect(await loadMovementStatus(movementId)).toBe(BankMovementStatus.UNRECONCILED);
    });
  });

  describe("account", () => {
    test("books the movement on the account and returns the reconciled movement", async () => {
      const movementId = await createMovement({ amount: 20000n });

      const result = await reconcile({
        movementId,
        args: { type: "account", accountId: incomeAccountId, description: null },
      });

      expect(result.status).toBe("success");
      if (result.status !== "success") return;
      expect(result.result.id).toBe(movementId);
      expect(result.result.status).toBe(BankMovementStatus.RECONCILED);

      const links = await db
        .select()
        .from(movementJournalEntries)
        .where(eq(movementJournalEntries.movementId, movementId));
      expect(links).toHaveLength(1);
    });
  });

  describe.each([crypto.randomUUID(), undefined])("with the stream id %p", (streamId) => {
    test("notifies the changes when reconciling with an invoice", async () => {
      const invoiceId = await openInvoice();
      const movementId = await createMovement({ amount: 1000n });

      const result = await changesDuring({
        client,
        fn: () =>
          ReconcileMovementService.create({
            db,
            userId: TEST_USER_ID,
            streamId,
            movementId,
          }).reconcile({ type: "invoice", invoiceId }),
      });

      expect(result).toEqual({
        status: "success",
        changes: [
          { table: "invoices", streamId: streamId ?? null },
          { table: "journal_entries", streamId: streamId ?? null },
          { table: "movements", streamId: streamId ?? null },
        ],
      });
    });

    test("notifies the changes when reconciling with a payslip", async () => {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: -600000n });

      const result = await changesDuring({
        client,
        fn: () =>
          ReconcileMovementService.create({
            db,
            userId: TEST_USER_ID,
            streamId,
            movementId,
          }).reconcile({ type: "payslip", payslipId }),
      });

      expect(result).toEqual({
        status: "success",
        changes: [
          { table: "journal_entries", streamId: streamId ?? null },
          { table: "movements", streamId: streamId ?? null },
        ],
      });
    });

    test("notifies the changes when reconciling with an account", async () => {
      const movementId = await createMovement({ amount: 1000n });

      const result = await changesDuring({
        client,
        fn: () =>
          ReconcileMovementService.create({
            db,
            userId: TEST_USER_ID,
            streamId,
            movementId,
          }).reconcile({ type: "account", accountId: incomeAccountId, description: null }),
      });

      expect(result).toEqual({
        status: "success",
        changes: [
          { table: "journal_entries", streamId: streamId ?? null },
          { table: "movements", streamId: streamId ?? null },
        ],
      });
    });
  });
});
