import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, eq, TransactionRollbackError } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { createOrganization, resetDb, seedUser } from "../../../../_test-utils";
import { getJournalBalanceInBaseCurrency } from "../../../../../src/jobs/workers/issue-payslips/_helpers/balance";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const accounts = DbSchema.Ledger.Accounts.AccountsSchema;
const journalEntries = DbSchema.Ledger.Journal.JournalEntriesSchema;
const postings = DbSchema.Ledger.Journal.PostingsSchema;
const accountingSettings = DbSchema.Core.Accounting.AccountingSettingsSchema;

describe("getJournalBalanceInBaseCurrency", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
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
  });

  const withRollback = async <T>(fn: (tx: Tx) => Promise<T>): Promise<T> => {
    const results: T[] = [];

    await db
      .transaction(async (tx) => {
        results.push(await fn(tx));
        tx.rollback();
      })
      .catch((err: unknown) => {
        if (!(err instanceof TransactionRollbackError)) {
          throw err;
        }
      });

    const [result] = results;
    assertNonNullish(result);
    return result;
  };

  const accountIdByCode = async (code: string): Promise<string> => {
    const [row] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.organizationId, organizationId), eq(accounts.code, code)));
    assertNonNullish(row);
    return row.id;
  };

  const insertEntry = async ({
    tx,
    currency,
    exchangeRate,
    lines,
  }: {
    tx: Tx;
    currency: string;
    exchangeRate: number;
    lines: { code: string; debit: bigint; credit: bigint }[];
  }): Promise<string> => {
    const [entry] = await tx
      .insert(journalEntries)
      .values({ organizationId, validOn: new Date("2026-03-31"), reference: "Payroll March" })
      .returning();
    assertNonNullish(entry);

    for (const { code, debit, credit } of lines) {
      await tx.insert(postings).values({
        organizationId,
        journalEntryId: entry.id,
        accountId: await accountIdByCode(code),
        currency,
        exchangeRate,
        debit,
        credit,
      });
    }

    return entry.id;
  };

  const salary = ({ net }: { net: bigint }) => [
    { code: "5000", debit: 600_000n, credit: 0n },
    { code: "2271", debit: 0n, credit: 31_800n },
    { code: "2271", debit: 0n, credit: 6_600n },
    { code: "1091", debit: 0n, credit: net },
  ];

  test("returns no difference and the base currency for postings in the base currency", async () => {
    const result = await withRollback(async (tx) => {
      const journalEntryId = await insertEntry({
        tx,
        currency: "CHF",
        exchangeRate: 1,
        lines: salary({ net: 561_600n }),
      });
      return await getJournalBalanceInBaseCurrency({ tx, journalEntryId });
    });

    expect(result).toEqual({ balance: 0n, baseCurrency: "CHF" });
  });

  test("returns the cent the debits exceed the credits once converted to the base currency", async () => {
    const result = await withRollback(async (tx) => {
      const journalEntryId = await insertEntry({
        tx,
        currency: "EUR",
        exchangeRate: 0.9302,
        lines: salary({ net: 561_600n }),
      });
      return await getJournalBalanceInBaseCurrency({ tx, journalEntryId });
    });

    expect(result).toEqual({ balance: 1n, baseCurrency: "CHF" });
  });

  test("returns the cent the credits exceed the debits once converted to the base currency", async () => {
    const result = await withRollback(async (tx) => {
      const journalEntryId = await insertEntry({
        tx,
        currency: "EUR",
        exchangeRate: 0.9304,
        lines: salary({ net: 561_600n }),
      });
      return await getJournalBalanceInBaseCurrency({ tx, journalEntryId });
    });

    expect(result).toEqual({ balance: -1n, baseCurrency: "CHF" });
  });

  test("returns the difference of postings that do not balance in their own currency", async () => {
    const result = await withRollback(async (tx) => {
      const journalEntryId = await insertEntry({
        tx,
        currency: "CHF",
        exchangeRate: 1,
        lines: salary({ net: 561_000n }),
      });
      return await getJournalBalanceInBaseCurrency({ tx, journalEntryId });
    });

    expect(result).toEqual({ balance: 600n, baseCurrency: "CHF" });
  });

  test("sums the postings of all the currencies of the entry", async () => {
    const result = await withRollback(async (tx) => {
      const journalEntryId = await insertEntry({
        tx,
        currency: "CHF",
        exchangeRate: 1,
        lines: salary({ net: 561_600n }),
      });
      await tx.insert(postings).values([
        {
          organizationId,
          journalEntryId,
          accountId: await accountIdByCode("5000"),
          currency: "EUR",
          exchangeRate: 0.9302,
          debit: 600_000n,
          credit: 0n,
        },
        {
          organizationId,
          journalEntryId,
          accountId: await accountIdByCode("1091"),
          currency: "EUR",
          exchangeRate: 0.9302,
          debit: 0n,
          credit: 600_000n,
        },
      ]);
      return await getJournalBalanceInBaseCurrency({ tx, journalEntryId });
    });

    expect(result).toEqual({ balance: 0n, baseCurrency: "CHF" });
  });

  test("returns the base currency of the organization", async () => {
    await db
      .update(accountingSettings)
      .set({ baseCurrency: "EUR" })
      .where(eq(accountingSettings.organizationId, organizationId));

    const result = await withRollback(async (tx) => {
      const journalEntryId = await insertEntry({
        tx,
        currency: "EUR",
        exchangeRate: 1,
        lines: salary({ net: 561_600n }),
      });
      return await getJournalBalanceInBaseCurrency({ tx, journalEntryId });
    });

    expect(result).toEqual({ balance: 0n, baseCurrency: "EUR" });
  });

  test("only counts the postings of the given entry", async () => {
    const result = await withRollback(async (tx) => {
      await insertEntry({
        tx,
        currency: "CHF",
        exchangeRate: 1,
        lines: salary({ net: 561_000n }),
      });
      const journalEntryId = await insertEntry({
        tx,
        currency: "CHF",
        exchangeRate: 1,
        lines: salary({ net: 561_600n }),
      });
      return await getJournalBalanceInBaseCurrency({ tx, journalEntryId });
    });

    expect(result).toEqual({ balance: 0n, baseCurrency: "CHF" });
  });
});
