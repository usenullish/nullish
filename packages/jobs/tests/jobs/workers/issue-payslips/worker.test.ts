import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  BatchJournalEntryType,
  BatchStatus,
  ContributionPayer,
  DbMaterializedView,
  DbSchema,
  OrganizationContribution,
  PayslipContributionPayer,
  PayslipStatus,
  WageRecurrence,
} from "@usenullish/nullish-schema/db";
import {
  createBatch,
  createEmployee,
  createEmployment,
  createIndividualContributionAmount,
  createOrganization,
  createWage,
  resetDb,
  seedUser,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  wageTypeIdByCode,
} from "../../../_test-utils";
import { DraftPayslipsWorker } from "../../../../src/jobs/workers/draft-payslips/worker";
import { IssuePayslipsWorker } from "../../../../src/jobs/workers/issue-payslips/worker";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const accounts = DbSchema.Ledger.Accounts.AccountsSchema;
const journalEntries = DbSchema.Ledger.Journal.JournalEntriesSchema;
const postings = DbSchema.Ledger.Journal.PostingsSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const batchJournalEntries = DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema;
const accountBalances = DbMaterializedView.Ledger.AccountBalances.AccountBalancesMaterializedView;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipAggregates = DbSchema.Payroll.PayslipAggregates.PayslipAggregatesSchema;
const statutoryContributions = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryAdminCosts = DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;
const organizationContributionRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

describe("IssuePayslipsWorker", () => {
  let organizationId: string;
  let monthlySalaryId: string;
  let batchId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
    await seedUser({ db, userId: TEST_OTHER_USER_ID });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
    await db.insert(periods).values({
      organizationId,
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });
    monthlySalaryId = await wageTypeIdByCode({ db, organizationId, code: "1000" });
    batchId = await createBatch({ db, organizationId });
  });

  const hire = async ({
    unitPrice,
    currency = "CHF",
  }: {
    unitPrice?: bigint;
    currency?: string;
  }) => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId } = await createEmployment({
      db,
      organizationId,
      employeeId,
      startOn: new Date("2025-01-01"),
    });
    if (unitPrice !== undefined) {
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice,
        currency,
      });
    }
    return { employmentId };
  };

  const draft = () =>
    DraftPayslipsWorker.create({
      db,
      payload: {
        userId: TEST_USER_ID,
        batchId,
        exchangeRates: [{ currency: "EUR", exchangeRate: 0.9302 }],
      },
    }).draft();

  const issue = ({ userId = TEST_USER_ID }: { userId?: string } = {}) =>
    IssuePayslipsWorker.create({ db, payload: { userId, batchId } }).issue();

  const accountIdByCode = async (code: string): Promise<string> => {
    const [row] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.organizationId, organizationId), eq(accounts.code, code)));
    assertNonNullish(row);
    return row.id;
  };

  const issueLinks = () =>
    db.select().from(batchJournalEntries).where(eq(batchJournalEntries.batchId, batchId));

  const postingsOfAccount = async (code: string) => {
    const accountId = await accountIdByCode(code);
    return await db
      .select({ debit: postings.debit, credit: postings.credit })
      .from(postings)
      .innerJoin(
        batchJournalEntries,
        eq(batchJournalEntries.journalEntryId, postings.journalEntryId),
      )
      .where(and(eq(batchJournalEntries.batchId, batchId), eq(postings.accountId, accountId)));
  };

  const postingsInCurrencyOfAccount = async (code: string) => {
    const accountId = await accountIdByCode(code);
    return await db
      .select({
        currency: postings.currency,
        exchangeRate: postings.exchangeRate,
        debit: postings.debit,
        credit: postings.credit,
      })
      .from(postings)
      .innerJoin(
        batchJournalEntries,
        eq(batchJournalEntries.journalEntryId, postings.journalEntryId),
      )
      .where(and(eq(batchJournalEntries.batchId, batchId), eq(postings.accountId, accountId)));
  };

  const sumAmounts = (rows: { amount: bigint }[]) =>
    rows.reduce((total, { amount }) => total + amount, 0n);

  const statutoryAmountsOfBatch = (payer?: PayslipContributionPayer) =>
    db
      .select({ amount: statutoryContributions.amount })
      .from(statutoryContributions)
      .innerJoin(payslips, eq(payslips.id, statutoryContributions.payslipId))
      .where(
        and(
          eq(payslips.batchId, batchId),
          payer === undefined ? undefined : eq(statutoryContributions.payer, payer),
        ),
      );

  const adminCostAmountsOfBatch = () =>
    db
      .select({ amount: statutoryAdminCosts.amount })
      .from(statutoryAdminCosts)
      .innerJoin(payslips, eq(payslips.id, statutoryAdminCosts.payslipId))
      .where(eq(payslips.batchId, batchId));

  const toPayOfBatch = () =>
    db
      .select({ amount: payslipAggregates.toPayAmount })
      .from(payslipAggregates)
      .innerJoin(payslips, eq(payslips.id, payslipAggregates.payslipId))
      .where(eq(payslips.batchId, batchId));

  test("books one entry on the last day of the batch", async () => {
    await hire({ unitPrice: 600_000n });
    await hire({ unitPrice: 400_000n });
    await draft();

    const result = await issue();

    expect(result.status).toBe("success");

    const links = await issueLinks();
    expect(links).toHaveLength(1);

    const [link] = links;
    assertNonNullish(link);
    expect(link.type).toBe(BatchJournalEntryType.ISSUE);

    const [entry] = await db
      .select({ validOn: journalEntries.validOn })
      .from(journalEntries)
      .where(eq(journalEntries.id, link.journalEntryId));
    expect(entry?.validOn).toEqual(new Date("2026-03-31"));
  });

  test("debits the earnings of all the payslips on the account of their wage type", async () => {
    await hire({ unitPrice: 600_000n });
    await hire({ unitPrice: 400_000n });
    await draft();

    await issue();

    expect(await postingsOfAccount("5000")).toEqual([{ debit: 1_000_000n, credit: 0n }]);
  });

  test("credits the deductions apart from the earnings of the same account", async () => {
    const { employmentId } = await hire({ unitPrice: 600_000n });
    await createWage({
      db,
      organizationId,
      employmentId,
      wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "2030" }),
      startOn: new Date("2026-03-15"),
      endOn: new Date("2026-03-15"),
      unitPrice: 120_000n,
      recurrence: WageRecurrence.ONE_TIME,
    });
    await createWage({
      db,
      organizationId,
      employmentId,
      wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "2050" }),
      startOn: new Date("2026-03-15"),
      endOn: new Date("2026-03-15"),
      unitPrice: 20_000n,
      recurrence: WageRecurrence.ONE_TIME,
    });
    await draft();

    await issue();

    expect(await postingsOfAccount("5005")).toEqual(
      expect.arrayContaining([
        { debit: 120_000n, credit: 0n },
        { debit: 0n, credit: 20_000n },
      ]),
    );
    expect(await postingsOfAccount("5005")).toHaveLength(2);
  });

  test("credits the AHV/ALV of the employees, of the employer and the admin costs in one posting", async () => {
    await hire({ unitPrice: 600_000n });
    await hire({ unitPrice: 400_000n });
    await draft();

    const due =
      sumAmounts(await statutoryAmountsOfBatch()) + sumAmounts(await adminCostAmountsOfBatch());

    await issue();

    expect(await postingsOfAccount("2271")).toEqual([{ debit: 0n, credit: due }]);
  });

  test("debits the AHV/ALV of the employer and the admin costs as an expense", async () => {
    await hire({ unitPrice: 600_000n });
    await draft();

    const expense =
      sumAmounts(await statutoryAmountsOfBatch(PayslipContributionPayer.EMPLOYER)) +
      sumAmounts(await adminCostAmountsOfBatch());

    await issue();

    expect(await postingsOfAccount("5700")).toEqual([{ debit: expense, credit: 0n }]);
  });

  test("credits the occupational pension of the employee and the employer in one posting", async () => {
    const { employmentId } = await hire({ unitPrice: 600_000n });
    await createIndividualContributionAmount({
      db,
      organizationId,
      employmentId,
      payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
      amount: 30_000n,
    });
    await draft();

    await issue();

    expect(await postingsOfAccount("2270")).toEqual([{ debit: 0n, credit: 60_000n }]);
    expect(await postingsOfAccount("5720")).toEqual([{ debit: 30_000n, credit: 0n }]);
  });

  test("credits the family allowance of the employee and of the employer in two postings", async () => {
    const { employmentId } = await hire({ unitPrice: 600_000n });
    await db.insert(employmentContributions).values({
      organizationId,
      employmentId,
      contribution: OrganizationContribution.FAMILY_ALLOWANCE,
    });
    await db.insert(organizationContributionRates).values({
      organizationId,
      contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      startOn: new Date("2026-01-01"),
      payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
      rate: 1,
    });
    await draft();

    await issue();

    expect(await postingsOfAccount("2272")).toEqual([
      { debit: 0n, credit: 6_000n },
      { debit: 0n, credit: 6_000n },
    ]);
    expect(await postingsOfAccount("5710")).toEqual([{ debit: 6_000n, credit: 0n }]);
  });

  test("credits the net salaries to the payroll clearing account", async () => {
    await hire({ unitPrice: 600_000n });
    await hire({ unitPrice: 400_000n });
    await draft();

    const toPay = sumAmounts(await toPayOfBatch());

    await issue();

    expect(await postingsOfAccount("1091")).toEqual([{ debit: 0n, credit: toPay }]);
  });

  test("refreshes the account balances after booking the entry", async () => {
    await hire({ unitPrice: 600_000n });
    await draft();

    await issue();

    const balances = await db
      .select({ balance: accountBalances.balance })
      .from(accountBalances)
      .where(eq(accountBalances.accountId, await accountIdByCode("1091")));

    expect(balances).not.toHaveLength(0);
  });

  test("issues the payslips and closes the batch", async () => {
    await hire({ unitPrice: 600_000n });
    await hire({ unitPrice: 400_000n });
    await draft();

    await issue();

    const statuses = await db
      .select({ status: payslips.status })
      .from(payslips)
      .where(eq(payslips.batchId, batchId));
    expect(statuses).toEqual([{ status: PayslipStatus.ISSUED }, { status: PayslipStatus.ISSUED }]);

    const [batch] = await db
      .select({ status: batches.status })
      .from(batches)
      .where(eq(batches.id, batchId));
    expect(batch?.status).toBe(BatchStatus.ISSUED);
  });

  const payslipStatuses = () =>
    db.select({ status: payslips.status }).from(payslips).where(eq(payslips.batchId, batchId));

  const batchStatus = async () => {
    const [batch] = await db
      .select({ status: batches.status })
      .from(batches)
      .where(eq(batches.id, batchId));
    return batch?.status;
  };

  describe("currencies", () => {
    test("books the payslips in another currency in their currency at their rate", async () => {
      await hire({ unitPrice: 600_000n, currency: "EUR" });
      await draft();

      await issue();

      expect(await postingsInCurrencyOfAccount("5000")).toEqual([
        { currency: "EUR", exchangeRate: 0.9302, debit: 600_000n, credit: 0n },
      ]);
      expect(await postingsInCurrencyOfAccount("1091")).toEqual([
        { currency: "EUR", exchangeRate: 0.9302, debit: 0n, credit: 561_600n },
      ]);
    });

    test("books the payslips of each currency apart", async () => {
      await hire({ unitPrice: 600_000n });
      await hire({ unitPrice: 600_000n, currency: "EUR" });
      await draft();

      await issue();

      const clearing = await postingsInCurrencyOfAccount("1091");
      expect(clearing).toHaveLength(2);
      expect(clearing).toEqual(
        expect.arrayContaining([
          { currency: "CHF", exchangeRate: 1, debit: 0n, credit: 561_600n },
          { currency: "EUR", exchangeRate: 0.9302, debit: 0n, credit: 561_600n },
        ]),
      );
    });

    test("credits the conversion difference to the rounding differences in the base currency", async () => {
      await hire({ unitPrice: 600_000n, currency: "EUR" });
      await draft();

      await issue();

      expect(await postingsInCurrencyOfAccount("6945")).toEqual([
        { currency: "CHF", exchangeRate: 1, debit: 0n, credit: 1n },
      ]);
    });

    test("books no rounding difference for payslips in the base currency", async () => {
      await hire({ unitPrice: 600_000n });
      await hire({ unitPrice: 400_000n });
      await draft();

      await issue();

      expect(await postingsOfAccount("6945")).toEqual([]);
    });
  });

  describe("nothing to book", () => {
    test("issues the payslips and closes the batch without an entry", async () => {
      await hire({});
      await draft();

      const result = await issue();

      expect(result.status).toBe("success");
      expect(await issueLinks()).toEqual([]);
      expect(await payslipStatuses()).toEqual([{ status: PayslipStatus.ISSUED }]);
      expect(await batchStatus()).toBe(BatchStatus.ISSUED);
    });

    test("closes a batch without payslip", async () => {
      const result = await issue();

      expect(result.status).toBe("success");
      expect(await issueLinks()).toEqual([]);
      expect(await batchStatus()).toBe(BatchStatus.ISSUED);
    });
  });

  describe("failures", () => {
    test("books nothing and keeps the drafts without an open period", async () => {
      await db.delete(periods).where(eq(periods.organizationId, organizationId));
      await hire({ unitPrice: 600_000n });
      await draft();

      const result = await issue();

      expect(result.status).toBe("error");
      expect(await issueLinks()).toEqual([]);
      expect(await payslipStatuses()).toEqual([{ status: PayslipStatus.DRAFT }]);
      expect(await batchStatus()).toBe(BatchStatus.DRAFT);
    });

    test("books nothing for a user who is not a member of the organization", async () => {
      await hire({ unitPrice: 600_000n });
      await draft();

      const result = await issue({ userId: TEST_OTHER_USER_ID });

      expect(result.status).toBe("error");
      expect(await issueLinks()).toEqual([]);
      expect(await payslipStatuses()).toEqual([{ status: PayslipStatus.DRAFT }]);
      expect(await batchStatus()).toBe(BatchStatus.DRAFT);
    });

    test("books nothing for a batch already issued", async () => {
      await hire({ unitPrice: 600_000n });
      await draft();
      await issue();
      const links = await issueLinks();

      const result = await issue();

      expect(result.status).toBe("success");
      expect(await issueLinks()).toEqual(links);
    });
  });
});
