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
  LegalSex,
  PayslipJournalEntryType,
  PayslipStatus,
  SystemAccountPurpose,
} from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { ReconcilePayslipService } from "../../../src/payroll/services/payslip.reconcile";
import type { PayslipServiceArgs } from "../../../src/payroll/services/_payslip.with-payment";
import {
  changesDuring,
  TEST_USER_ID,
  createBankStatement,
  createOrganization,
  insertEmployment,
  randomDedupeHash,
  resetDb,
  seedUsers,
  workingScheduleIdOf,
} from "../../_test-utils";

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const accounts = DbSchema.Ledger.Accounts.AccountsSchema;
const systemAccounts = DbSchema.Ledger.SystemAccounts.SystemAccountsSchema;
const journalEntries = DbSchema.Ledger.Journal.JournalEntriesSchema;
const postings = DbSchema.Ledger.Journal.PostingsSchema;
const bankRelations = DbSchema.Core.Bank.BankRelationsSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
const payslipJournalEntries = DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema;
const movements = DbSchema.Banking.Movements.MovementsSchema;
const movementJournalEntries = DbSchema.Banking.MovementJournal.MovementJournalEntriesSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const reconcileService = (payslipId: string): ReconcilePayslipService =>
  ReconcilePayslipService.create({
    db: db as unknown as PayslipServiceArgs["db"],
    userId: TEST_USER_ID,
    payslipId: payslipId as PayslipServiceArgs["payslipId"],
  });

describe("ReconcilePayslipService", () => {
  let orgId: string;
  let bankRelationId: string;
  let bankLedgerAccountId: string;
  let systemBankLedgerAccountId: string;
  let statementId: string;

  const wageTypeId = async (code: string): Promise<string> => {
    const [row] = await db
      .select({ id: wageTypes.id })
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, orgId), eq(wageTypes.code, code)));
    assertNonNullish(row);
    return row.id;
  };

  const createDraftPayslip = async ({
    deduction,
  }: { deduction?: bigint } = {}): Promise<string> => {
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

    await db.insert(lines).values({
      organizationId: orgId,
      payslipId: payslip.id,
      wageTypeId: await wageTypeId("1000"),
      quantity: 1,
      unitPrice: 600000n,
    });

    if (deduction !== undefined) {
      await db.insert(lines).values({
        organizationId: orgId,
        payslipId: payslip.id,
        wageTypeId: await wageTypeId("2050"),
        quantity: 1,
        unitPrice: deduction,
      });
    }

    return payslip.id;
  };

  const createIssuedPayslip = async (args?: { deduction?: bigint }): Promise<string> => {
    const payslipId = await createDraftPayslip(args);

    await db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, payslipId));

    return payslipId;
  };

  const createMovement = async ({
    amount,
    currency = "CHF",
    status = BankMovementStatus.UNRECONCILED,
  }: {
    amount: bigint;
    currency?: string;
    status?: BankMovementStatus;
  }): Promise<string> => {
    const [row] = await db
      .insert(movements)
      .values({
        organizationId: orgId,
        bankRelationId,
        statementId,
        bankReference: crypto.randomUUID(),
        dedupeHash: randomDedupeHash(),
        bookedOn: new Date("2026-03-25"),
        amount,
        currency,
        status,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const loadPayslipStatus = async (payslipId: string): Promise<string> => {
    const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));
    assertNonNullish(row);
    return row.status;
  };

  const loadMovementStatus = async (movementId: string): Promise<string> => {
    const [row] = await db.select().from(movements).where(eq(movements.id, movementId));
    assertNonNullish(row);
    return row.status;
  };

  const loadPaymentJournalEntryId = async (payslipId: string): Promise<string> => {
    const [link] = await db
      .select()
      .from(payslipJournalEntries)
      .where(
        and(
          eq(payslipJournalEntries.payslipId, payslipId),
          eq(payslipJournalEntries.type, PayslipJournalEntryType.PAYMENT),
        ),
      );
    assertNonNullish(link);
    return link.journalEntryId;
  };

  const countPayments = async (payslipId: string): Promise<number> => {
    const links = await db
      .select()
      .from(payslipJournalEntries)
      .where(eq(payslipJournalEntries.payslipId, payslipId));
    return links.length;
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

    const [systemBank] = await db
      .select()
      .from(systemAccounts)
      .where(
        and(
          eq(systemAccounts.organizationId, orgId),
          eq(systemAccounts.purpose, SystemAccountPurpose.BANK_ACCOUNT),
        ),
      );
    assertNonNullish(systemBank);
    systemBankLedgerAccountId = systemBank.accountId;

    const assetAccounts = await db
      .select({ id: accounts.id, parentId: accounts.parentId })
      .from(accounts)
      .where(and(eq(accounts.organizationId, orgId), eq(accounts.type, AccountType.ASSET)));
    const parentIds = new Set(assetAccounts.map(({ parentId }) => parentId));
    const ledgerAccount = assetAccounts.find(
      ({ id }) => !parentIds.has(id) && id !== systemBankLedgerAccountId,
    );
    assertNonNullish(ledgerAccount);
    bankLedgerAccountId = ledgerAccount.id;

    const [bankRelation] = await db
      .insert(bankRelations)
      .values({
        organizationId: orgId,
        name: "Main bank",
        iban: "CH9300762011623852957",
        currency: "CHF",
        accountId: bankLedgerAccountId,
      })
      .returning();
    assertNonNullish(bankRelation);
    bankRelationId = bankRelation.id;

    statementId = await createBankStatement(db, { organizationId: orgId, bankRelationId });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("payment", () => {
    test("pays the payslip on the ledger account of the bank relation", async () => {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: -600000n });

      const result = await reconcileService(payslipId).reconcile({ movementId });

      expect(result.status).toBe("success");
      if (result.status !== "success") return;
      expect(result.result.id).toBe(movementId);
      expect(result.result.status).toBe(BankMovementStatus.RECONCILED);
      expect(await loadPayslipStatus(payslipId)).toBe(PayslipStatus.PAID);

      const journalEntryId = await loadPaymentJournalEntryId(payslipId);
      const rows = await db
        .select()
        .from(postings)
        .where(eq(postings.journalEntryId, journalEntryId));

      const bankPosting = rows.find(({ accountId }) => accountId === bankLedgerAccountId);
      assertNonNullish(bankPosting);
      expect(bankPosting.credit).toBe(600000n);
      expect(rows.some(({ accountId }) => accountId === systemBankLedgerAccountId)).toBeFalse();
    });

    test("pays a negative amount to pay with an incoming movement", async () => {
      const payslipId = await createIssuedPayslip({ deduction: 700000n });
      const movementId = await createMovement({ amount: 100000n });

      const result = await reconcileService(payslipId).reconcile({ movementId });

      expect(result.status).toBe("success");
      expect(await loadPayslipStatus(payslipId)).toBe(PayslipStatus.PAID);

      const journalEntryId = await loadPaymentJournalEntryId(payslipId);
      const rows = await db
        .select()
        .from(postings)
        .where(eq(postings.journalEntryId, journalEntryId));

      const bankPosting = rows.find(({ accountId }) => accountId === bankLedgerAccountId);
      assertNonNullish(bankPosting);
      expect(bankPosting.debit).toBe(100000n);
    });

    test("dates the payment on the booking date of the movement", async () => {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: -600000n });

      await reconcileService(payslipId).reconcile({ movementId });

      const journalEntryId = await loadPaymentJournalEntryId(payslipId);
      const [entry] = await db
        .select()
        .from(journalEntries)
        .where(eq(journalEntries.id, journalEntryId));
      assertNonNullish(entry);
      expect(entry.validOn).toEqual(new Date("2026-03-25"));
    });
  });

  describe("movement", () => {
    test("marks the movement reconciled and links it to the payment journal entry", async () => {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: -600000n });

      await reconcileService(payslipId).reconcile({ movementId });

      expect(await loadMovementStatus(movementId)).toBe(BankMovementStatus.RECONCILED);

      const links = await db
        .select()
        .from(movementJournalEntries)
        .where(eq(movementJournalEntries.movementId, movementId));
      expect(links.map(({ journalEntryId }) => journalEntryId)).toEqual([
        await loadPaymentJournalEntryId(payslipId),
      ]);
    });
  });

  describe("guardrails", () => {
    test("returns an error Result for a movement already reconciled", async () => {
      const payslipId = await createIssuedPayslip();
      const otherPayslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: -600000n });
      await reconcileService(payslipId).reconcile({ movementId });

      const result = await reconcileService(otherPayslipId).reconcile({ movementId });

      expect(result.status).toBe("error");
      expect(await countPayments(otherPayslipId)).toBe(0);
    });

    test("returns an error Result for an ignored movement", async () => {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({
        amount: -600000n,
        status: BankMovementStatus.IGNORED,
      });

      const result = await reconcileService(payslipId).reconcile({ movementId });

      expect(result.status).toBe("error");
      expect(await countPayments(payslipId)).toBe(0);
    });

    test("returns an error Result for a movement of another amount than the amount to pay", async () => {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: -500000n });

      const result = await reconcileService(payslipId).reconcile({ movementId });

      expect(result.status).toBe("error");
      expect(await loadMovementStatus(movementId)).toBe(BankMovementStatus.UNRECONCILED);
      expect(await loadPayslipStatus(payslipId)).toBe(PayslipStatus.ISSUED);
    });

    test("returns an error Result for an incoming movement of the amount to pay", async () => {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: 600000n });

      const result = await reconcileService(payslipId).reconcile({ movementId });

      expect(result.status).toBe("error");
      expect(await loadMovementStatus(movementId)).toBe(BankMovementStatus.UNRECONCILED);
    });

    test("returns an error Result for a movement in another currency than the base currency", async () => {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: -600000n, currency: "EUR" });

      const result = await reconcileService(payslipId).reconcile({ movementId });

      expect(result.status).toBe("error");
      expect(await loadMovementStatus(movementId)).toBe(BankMovementStatus.UNRECONCILED);
    });

    test("returns an error Result for a payslip that is not issued and leaves the movement unreconciled", async () => {
      const payslipId = await createDraftPayslip();
      const movementId = await createMovement({ amount: -600000n });

      const result = await reconcileService(payslipId).reconcile({ movementId });

      expect(result.status).toBe("error");
      expect(await loadMovementStatus(movementId)).toBe(BankMovementStatus.UNRECONCILED);
      expect(await loadPayslipStatus(payslipId)).toBe(PayslipStatus.DRAFT);
    });
  });

  describe.each([crypto.randomUUID(), undefined])("with the stream id %p", (streamId) => {
    test("notifies the changes when reconciling a payslip", async () => {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: -600000n });

      const result = await changesDuring({
        client,
        fn: () =>
          ReconcilePayslipService.create({
            db: db as unknown as PayslipServiceArgs["db"],
            userId: TEST_USER_ID,
            streamId,
            payslipId: payslipId as PayslipServiceArgs["payslipId"],
          }).reconcile({ movementId }),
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
