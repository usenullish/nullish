import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, eq, sql } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import type { Tx } from "@usenullish/nullish-db";
import {
  BatchStatus,
  CivilStatus,
  DbSchema,
  LegalSex,
  PayslipJournalEntryType,
  PayslipStatus,
  SystemAccountPurpose,
} from "@usenullish/nullish-schema/db";
import { PayPayslipService } from "../../../src/payroll/services/payslip.pay";
import type { PayslipServiceArgs } from "../../../src/payroll/services/_payslip.with-payment";
import {
  createBankRelation,
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const batchExchangeRates = DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
const aggregates = DbSchema.Payroll.PayslipAggregates.PayslipAggregatesSchema;
const payslipJournalEntries = DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema;
const journalEntries = DbSchema.Ledger.Journal.JournalEntriesSchema;
const postings = DbSchema.Ledger.Journal.PostingsSchema;
const systemAccounts = DbSchema.Ledger.SystemAccounts.SystemAccountsSchema;
const bankRelations = DbSchema.Core.Bank.BankRelationsSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const payService = (payslipId: string): PayPayslipService =>
  PayPayslipService.create({
    db: db as unknown as PayslipServiceArgs["db"],
    userId: TEST_USER_ID,
    payslipId: payslipId as PayslipServiceArgs["payslipId"],
  });

describe("payroll/services/payslip.pay", () => {
  let orgId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);

    await db.insert(periods).values({
      organizationId: orgId,
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const createBatch = async (): Promise<string> => {
    const [batch] = await db
      .insert(batches)
      .values({ organizationId: orgId, ...march })
      .returning();
    assertNonNullish(batch);
    return batch.id;
  };

  const createDraftPayslip = async (
    {
      currency,
      exchangeRate,
      batchId,
    }: { currency: string; exchangeRate: number; batchId?: string } = {
      currency: "CHF",
      exchangeRate: 1,
    },
  ): Promise<string> => {
    const payslipBatchId = batchId ?? (await createBatch());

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

    if (currency !== "CHF") {
      await db
        .insert(batchExchangeRates)
        .values({ organizationId: orgId, batchId: payslipBatchId, currency, exchangeRate })
        .onConflictDoNothing();
    }

    const [payslip] = await db
      .insert(payslips)
      .values({
        organizationId: orgId,
        batchId: payslipBatchId,
        employmentId,
        positionId: position.id,
        ...march,
        currency,
        exchangeRate,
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

  const createIssuedPayslip = async (
    args?: Parameters<typeof createDraftPayslip>[0],
  ): Promise<string> => {
    const payslipId = await createDraftPayslip(args);

    await db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, payslipId));

    return payslipId;
  };

  const readToPay = async (payslipId: string): Promise<bigint> => {
    const [row] = await db.select().from(aggregates).where(eq(aggregates.payslipId, payslipId));
    assertNonNullish(row);
    return row.toPayAmount;
  };

  const systemAccountId = async (purpose: SystemAccountPurpose): Promise<string> => {
    const [row] = await db
      .select()
      .from(systemAccounts)
      .where(and(eq(systemAccounts.organizationId, orgId), eq(systemAccounts.purpose, purpose)));
    assertNonNullish(row);
    return row.accountId;
  };

  const readPayment = async (payslipId: string) => {
    const [link] = await db
      .select()
      .from(payslipJournalEntries)
      .where(eq(payslipJournalEntries.payslipId, payslipId));
    assertNonNullish(link);

    const [entry] = await db
      .select()
      .from(journalEntries)
      .where(eq(journalEntries.id, link.journalEntryId));
    assertNonNullish(entry);

    const entryPostings = await db
      .select()
      .from(postings)
      .where(eq(postings.journalEntryId, link.journalEntryId));

    return { link, entry, postings: entryPostings };
  };

  describe("pay", () => {
    let payslipId: string;

    beforeEach(async () => {
      payslipId = await createIssuedPayslip();
    });

    test("sets the payslip to paid", async () => {
      const result = await payService(payslipId).pay({
        currency: "CHF",
        exchangeRate: 1,
        validOn: new Date("2026-03-25"),
      });

      expect(result.status).toBe("success");
      expect(result.status === "success" && result.result.status).toBe(PayslipStatus.PAID);

      const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));
      expect(row?.status).toBe(PayslipStatus.PAID);
    });

    test("links the journal entry to the payslip as its payment", async () => {
      await payService(payslipId).pay({
        currency: "CHF",
        exchangeRate: 1,
        validOn: new Date("2026-03-25"),
      });

      const { link, entry } = await readPayment(payslipId);

      expect(link.type).toBe(PayslipJournalEntryType.PAYMENT);
      expect(link.organizationId).toBe(orgId);
      expect(entry.validOn).toEqual(new Date("2026-03-25"));
    });

    test("debits the payroll clearing and credits the bank account with the amount to pay", async () => {
      const toPay = await readToPay(payslipId);

      await payService(payslipId).pay({
        currency: "CHF",
        exchangeRate: 1,
        validOn: new Date("2026-03-25"),
      });

      const { postings: entryPostings } = await readPayment(payslipId);

      const payrollClearingId = await systemAccountId(SystemAccountPurpose.PAYROLL_CLEARING);
      const bankId = await systemAccountId(SystemAccountPurpose.BANK_ACCOUNT);

      expect(
        entryPostings.map(({ accountId, debit, credit, currency }) => ({
          accountId,
          debit,
          credit,
          currency,
        })),
      ).toEqual(
        expect.arrayContaining([
          { accountId: payrollClearingId, debit: toPay, credit: 0n, currency: "CHF" },
          { accountId: bankId, debit: 0n, credit: toPay, currency: "CHF" },
        ]),
      );
      expect(entryPostings).toHaveLength(2);
    });

    test("credits the account of the bank relation", async () => {
      const bankRelationId = await createBankRelation(db, orgId);
      const [bankRelation] = await db
        .select()
        .from(bankRelations)
        .where(eq(bankRelations.id, bankRelationId));
      assertNonNullish(bankRelation);

      await payService(payslipId).pay({
        currency: "CHF",
        exchangeRate: 1,
        validOn: new Date("2026-03-25"),
        bankRelationId,
      });

      const { postings: entryPostings } = await readPayment(payslipId);

      const credited = entryPostings.find(({ credit }) => credit > 0n);
      expect(credited?.accountId).toBe(bankRelation.accountId);
    });

    test("returns an error Result for a payslip already paid", async () => {
      await payService(payslipId).pay({
        currency: "CHF",
        exchangeRate: 1,
        validOn: new Date("2026-03-25"),
      });

      const result = await payService(payslipId).pay({
        currency: "CHF",
        exchangeRate: 1,
        validOn: new Date("2026-03-26"),
      });

      expect(result.status).toBe("error");

      const links = await db
        .select()
        .from(payslipJournalEntries)
        .where(eq(payslipJournalEntries.payslipId, payslipId));
      expect(links).toHaveLength(1);
    });
  });

  describe("pay a payslip with nothing to pay", () => {
    let payslipId: string;

    beforeEach(async () => {
      payslipId = await createDraftPayslip();

      await db.delete(lines).where(eq(lines.payslipId, payslipId));

      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.id, payslipId));
    });

    test("sets the payslip to paid without a journal entry", async () => {
      expect(await readToPay(payslipId)).toBe(0n);

      const result = await payService(payslipId).pay({
        currency: "CHF",
        exchangeRate: 1,
        validOn: new Date("2026-03-25"),
      });

      expect(result.status === "success" && result.result.status).toBe(PayslipStatus.PAID);

      const links = await db
        .select()
        .from(payslipJournalEntries)
        .where(eq(payslipJournalEntries.payslipId, payslipId));

      expect(links).toEqual([]);
    });
  });

  describe("pay in a foreign currency", () => {
    let payslipId: string;

    beforeEach(async () => {
      payslipId = await createIssuedPayslip({ currency: "EUR", exchangeRate: 0.93 });
    });

    const readBaseAmounts = async () => {
      const { postings: entryPostings } = await readPayment(payslipId);

      return entryPostings.map(({ accountId, debit, credit, currency, exchangeRate }) => ({
        accountId,
        debit,
        credit,
        currency,
        exchangeRate,
      }));
    };

    test("books a loss when paid at a higher rate than the payslip", async () => {
      const toPay = await readToPay(payslipId);

      const result = await payService(payslipId).pay({
        currency: "EUR",
        exchangeRate: 0.94,
        validOn: new Date("2026-03-25"),
      });

      expect(result.status).toBe("success");

      expect(await readBaseAmounts()).toEqual(
        expect.arrayContaining([
          {
            accountId: await systemAccountId(SystemAccountPurpose.PAYROLL_CLEARING),
            debit: toPay,
            credit: 0n,
            currency: "EUR",
            exchangeRate: 0.93,
          },
          {
            accountId: await systemAccountId(SystemAccountPurpose.BANK_ACCOUNT),
            debit: 0n,
            credit: toPay,
            currency: "EUR",
            exchangeRate: 0.94,
          },
          {
            accountId: await systemAccountId(SystemAccountPurpose.EXCHANGE_RATE_LOSSES),
            debit: toPay / 100n,
            credit: 0n,
            currency: "CHF",
            exchangeRate: 1,
          },
        ]),
      );
    });

    test("books a gain when paid at a lower rate than the payslip", async () => {
      const toPay = await readToPay(payslipId);

      await payService(payslipId).pay({
        currency: "EUR",
        exchangeRate: 0.92,
        validOn: new Date("2026-03-25"),
      });

      const entryPostings = await readBaseAmounts();

      expect(entryPostings).toContainEqual({
        accountId: await systemAccountId(SystemAccountPurpose.EXCHANGE_RATE_GAINS),
        debit: 0n,
        credit: toPay / 100n,
        currency: "CHF",
        exchangeRate: 1,
      });
      expect(entryPostings).toHaveLength(3);
    });

    test("books no difference when paid at the rate of the payslip", async () => {
      await payService(payslipId).pay({
        currency: "EUR",
        exchangeRate: 0.93,
        validOn: new Date("2026-03-25"),
      });

      expect(await readBaseAmounts()).toHaveLength(2);
    });

    test("returns an error Result for a payment in another currency than the payslip", async () => {
      const result = await payService(payslipId).pay({
        currency: "CHF",
        exchangeRate: 1,
        validOn: new Date("2026-03-25"),
      });

      expect(result.status).toBe("error");
      expect(result.status === "error" && result.err instanceof Error && result.err.message).toBe(
        "Payment currency (CHF) must match payslip currency (EUR)",
      );
    });
  });

  describe("pay with rates that do not convert exactly", () => {
    const readPostings = async (payslipId: string) => {
      const { postings: entryPostings } = await readPayment(payslipId);

      return entryPostings.map(({ accountId, debit, credit }) => ({ accountId, debit, credit }));
    };

    test("books the difference of the rounded base amounts as a loss", async () => {
      const payslipId = await createIssuedPayslip({ currency: "EUR", exchangeRate: 0.9300016 });

      expect(await readToPay(payslipId)).toBe(600000n);

      const result = await payService(payslipId).pay({
        currency: "EUR",
        exchangeRate: 0.9400067,
        validOn: new Date("2026-03-25"),
      });

      expect(result.status).toBe("success");

      const entryPostings = await readPostings(payslipId);

      expect(entryPostings).toContainEqual({
        accountId: await systemAccountId(SystemAccountPurpose.EXCHANGE_RATE_LOSSES),
        debit: 564004n - 558001n,
        credit: 0n,
      });
      expect(entryPostings).toHaveLength(3);
    });

    test("books the difference of the rounded base amounts of a negative amount to pay as a gain", async () => {
      const payslipId = await createDraftPayslip({ currency: "EUR", exchangeRate: 0.9300016 });

      const [deduction] = await db
        .select({ id: wageTypes.id })
        .from(wageTypes)
        .where(and(eq(wageTypes.organizationId, orgId), eq(wageTypes.code, "2050")));
      assertNonNullish(deduction);

      await db.insert(lines).values({
        organizationId: orgId,
        payslipId,
        wageTypeId: deduction.id,
        quantity: 1,
        unitPrice: 700000n,
      });

      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.id, payslipId));

      expect(await readToPay(payslipId)).toBe(-100000n);

      const result = await payService(payslipId).pay({
        currency: "EUR",
        exchangeRate: 0.9400067,
        validOn: new Date("2026-03-25"),
      });

      expect(result.status).toBe("success");

      expect(await readPostings(payslipId)).toEqual(
        expect.arrayContaining([
          {
            accountId: await systemAccountId(SystemAccountPurpose.PAYROLL_CLEARING),
            debit: 0n,
            credit: 100000n,
          },
          {
            accountId: await systemAccountId(SystemAccountPurpose.BANK_ACCOUNT),
            debit: 100000n,
            credit: 0n,
          },
          {
            accountId: await systemAccountId(SystemAccountPurpose.EXCHANGE_RATE_GAINS),
            debit: 0n,
            credit: 94001n - 93000n,
          },
        ]),
      );
    });
  });

  test("returns an error Result for a payment in the base currency with a rate other than one", async () => {
    const payslipId = await createIssuedPayslip();

    const result = await payService(payslipId).pay({
      currency: "CHF",
      exchangeRate: 0.95,
      validOn: new Date("2026-03-25"),
    });

    expect(result.status).toBe("error");
    expect(result.status === "error" && result.err instanceof Error && result.err.message).toBe(
      "Payment currency (CHF) matches the organization's base currency (CHF) but exchangeRate is 0.95, expected 1",
    );
  });

  test("returns an error Result for a draft payslip", async () => {
    const payslipId = await createDraftPayslip();

    const result = await payService(payslipId).pay({
      currency: "CHF",
      exchangeRate: 1,
      validOn: new Date("2026-03-25"),
    });

    expect(result.status).toBe("error");

    const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));
    expect(row?.status).toBe(PayslipStatus.DRAFT);
  });

  describe("pay the batch", () => {
    const pay = (payslipId: string) =>
      payService(payslipId).pay({
        currency: "CHF",
        exchangeRate: 1,
        validOn: new Date("2026-03-25"),
      });

    const issueBatch = (batchId: string) =>
      db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, batchId));

    const readBatchStatus = async (batchId: string) => {
      const [row] = await db.select().from(batches).where(eq(batches.id, batchId));
      return row?.status;
    };

    test("sets the batch to paid once its last payslip is paid", async () => {
      const batchId = await createBatch();
      const firstPayslipId = await createIssuedPayslip({
        currency: "CHF",
        exchangeRate: 1,
        batchId,
      });
      const secondPayslipId = await createIssuedPayslip({
        currency: "CHF",
        exchangeRate: 1,
        batchId,
      });
      await issueBatch(batchId);

      await pay(firstPayslipId);
      await pay(secondPayslipId);

      expect(await readBatchStatus(batchId)).toBe(BatchStatus.PAID);
    });

    test("leaves the batch issued while another payslip is unpaid", async () => {
      const batchId = await createBatch();
      const payslipId = await createIssuedPayslip({ currency: "CHF", exchangeRate: 1, batchId });
      await createIssuedPayslip({ currency: "CHF", exchangeRate: 1, batchId });
      await issueBatch(batchId);

      await pay(payslipId);

      expect(await readBatchStatus(batchId)).toBe(BatchStatus.ISSUED);
    });

    test("leaves a draft batch draft when all its payslips are paid", async () => {
      const batchId = await createBatch();
      const payslipId = await createIssuedPayslip({ currency: "CHF", exchangeRate: 1, batchId });

      const result = await pay(payslipId);

      expect(result.status).toBe("success");
      expect(await readBatchStatus(batchId)).toBe(BatchStatus.DRAFT);
    });
  });

  describe("pay in the transaction of the caller", () => {
    const args = { currency: "CHF", exchangeRate: 1, validOn: new Date("2026-03-25") };

    const asUser = <T>(fn: (tx: Tx) => Promise<T>) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
        return await fn(tx);
      });

    const readStatus = async (payslipId: string) => {
      const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));
      return row?.status;
    };

    const readLinks = (payslipId: string) =>
      db.select().from(payslipJournalEntries).where(eq(payslipJournalEntries.payslipId, payslipId));

    test("pays the payslip in the transaction of the caller", async () => {
      const payslipId = await createIssuedPayslip();

      const payslip = await asUser((tx) => payService(payslipId).__payInTx__({ tx, args }));

      expect(payslip.status).toBe(PayslipStatus.PAID);
      expect(await readStatus(payslipId)).toBe(PayslipStatus.PAID);
      expect(await readLinks(payslipId)).toHaveLength(1);
    });

    test("rolls the payment back with the transaction of the caller", async () => {
      const payslipId = await createIssuedPayslip();

      const error = await asUser(async (tx) => {
        await payService(payslipId).__payInTx__({ tx, args });
        throw new Error("Rolled back by the caller");
      }).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(Error);
      expect(await readStatus(payslipId)).toBe(PayslipStatus.ISSUED);
      expect(await readLinks(payslipId)).toEqual([]);
    });
  });
});
