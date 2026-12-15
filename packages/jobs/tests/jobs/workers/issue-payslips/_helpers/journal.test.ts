import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, asc, eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import { insertJournal } from "@usenullish/nullish-queries";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  BatchJournalEntryType,
  DbSchema,
  SystemAccountPurpose,
} from "@usenullish/nullish-schema/db";
import { createBatch, createOrganization, resetDb, seedUser } from "../../../../_test-utils";
import { getBatch } from "../../../../../src/jobs/workers/draft-payslips/_helpers/payslips";
import {
  insertRoundingDifferencePosting,
  type JournalInsertPosting,
  linkIssueJournal,
  listSystemAccounts,
  systemAccountId,
} from "../../../../../src/jobs/workers/issue-payslips/_helpers/journal";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const accounts = DbSchema.Ledger.Accounts.AccountsSchema;
const journalEntries = DbSchema.Ledger.Journal.JournalEntriesSchema;
const postings = DbSchema.Ledger.Journal.PostingsSchema;
const batchJournalEntries = DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema;

describe("journal helpers", () => {
  let organizationId: string;
  let batchId: string;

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
    batchId = await createBatch({ db, organizationId });
  });

  const accountIdByCode = async (code: string): Promise<string> => {
    const [row] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.organizationId, organizationId), eq(accounts.code, code)));
    assertNonNullish(row);
    return row.id;
  };

  const salaryPostings = async ({
    currency,
    exchangeRate,
  }: {
    currency: string;
    exchangeRate: number;
  }): Promise<[JournalInsertPosting, ...JournalInsertPosting[]]> => [
    {
      accountId: await accountIdByCode("5000"),
      currency,
      exchangeRate,
      debit: 600_000n,
      credit: 0n,
    },
    {
      accountId: await accountIdByCode("2271"),
      currency,
      exchangeRate,
      debit: 0n,
      credit: 31_800n,
    },
    { accountId: await accountIdByCode("2271"), currency, exchangeRate, debit: 0n, credit: 6_600n },
    {
      accountId: await accountIdByCode("1091"),
      currency,
      exchangeRate,
      debit: 0n,
      credit: 561_600n,
    },
  ];

  const book = ({
    postings: journalPostings,
    balance,
  }: {
    postings: [JournalInsertPosting, ...JournalInsertPosting[]];
    balance?: bigint;
  }) =>
    db.transaction(async (tx: Tx) => {
      const batch = await getBatch({ tx, id: batchId });
      const { entry } = await insertJournal({
        tx,
        values: {
          entry: { organizationId: batch.organizationId, validOn: batch.endOn, reference: null },
          postings: journalPostings,
        },
      });

      if (balance !== undefined) {
        const systemAccounts = await listSystemAccounts({ tx, organizationId });
        await insertRoundingDifferencePosting({
          tx,
          entry,
          index: journalPostings.length,
          systemAccounts,
          baseCurrency: "CHF",
          balance,
        });
      }

      await linkIssueJournal({ tx, batch, journalEntryId: entry.id });

      return entry;
    });

  const postingsOfEntry = (journalEntryId: string) =>
    db
      .select({
        accountId: postings.accountId,
        currency: postings.currency,
        exchangeRate: postings.exchangeRate,
        debit: postings.debit,
        credit: postings.credit,
        description: postings.description,
      })
      .from(postings)
      .where(eq(postings.journalEntryId, journalEntryId))
      .orderBy(asc(postings.createdAt));

  describe("listSystemAccounts", () => {
    test("returns the system accounts of the organization", async () => {
      const systemAccounts = await db.transaction((tx) =>
        listSystemAccounts({ tx, organizationId }),
      );

      expect(systemAccounts).toEqual(
        expect.arrayContaining([
          {
            purpose: SystemAccountPurpose.PAYROLL_CLEARING,
            accountId: await accountIdByCode("1091"),
          },
          {
            purpose: SystemAccountPurpose.ROUNDING_DIFFERENCES,
            accountId: await accountIdByCode("6945"),
          },
        ]),
      );
    });

    test("returns the system accounts of the given organization only", async () => {
      const otherOrganizationId = await createOrganization({ db, withAddress: false });

      const systemAccounts = await db.transaction((tx) =>
        listSystemAccounts({ tx, organizationId: otherOrganizationId }),
      );

      expect(systemAccounts.map(({ accountId }) => accountId)).not.toContain(
        await accountIdByCode("1091"),
      );
    });
  });

  describe("systemAccountId", () => {
    const systemAccounts = [
      { purpose: SystemAccountPurpose.PAYROLL_CLEARING, accountId: "1091" },
      { purpose: SystemAccountPurpose.ROUNDING_DIFFERENCES, accountId: "6945" },
    ];

    test("returns the account of the purpose", () => {
      expect(
        systemAccountId({ systemAccounts, purpose: SystemAccountPurpose.ROUNDING_DIFFERENCES }),
      ).toBe("6945");
    });

    test("throws when the organization has no account for the purpose", () => {
      expect(() =>
        systemAccountId({ systemAccounts, purpose: SystemAccountPurpose.SOCIAL_SECURITY_DUE }),
      ).toThrow();
    });
  });

  describe("insertJournal", () => {
    test("inserts one entry on the last day of the batch without reference", async () => {
      const entry = await book({
        postings: await salaryPostings({ currency: "CHF", exchangeRate: 1 }),
      });

      const [row] = await db
        .select({
          organizationId: journalEntries.organizationId,
          validOn: journalEntries.validOn,
          reference: journalEntries.reference,
        })
        .from(journalEntries)
        .where(eq(journalEntries.id, entry.id));

      expect(row).toEqual({
        organizationId,
        validOn: new Date("2026-03-31"),
        reference: null,
      });
    });

    test("inserts the postings in their order without description", async () => {
      const journalPostings = await salaryPostings({ currency: "CHF", exchangeRate: 1 });

      const entry = await book({ postings: journalPostings });

      expect(await postingsOfEntry(entry.id)).toEqual(
        journalPostings.map((posting) => ({ ...posting, description: null })),
      );
    });

    test("keeps the currency and the exchange rate of the postings", async () => {
      const journalPostings = await salaryPostings({ currency: "EUR", exchangeRate: 0.93 });

      const entry = await book({ postings: journalPostings });

      expect(await postingsOfEntry(entry.id)).toEqual(
        journalPostings.map((posting) => ({ ...posting, description: null })),
      );
    });
  });

  describe("insertRoundingDifferencePosting", () => {
    test("credits a positive difference to the rounding differences in the base currency", async () => {
      const journalPostings = await salaryPostings({ currency: "EUR", exchangeRate: 0.9302 });

      const entry = await book({ postings: journalPostings, balance: 1n });

      expect(await postingsOfEntry(entry.id)).toEqual([
        ...journalPostings.map((posting) => ({ ...posting, description: null })),
        {
          accountId: await accountIdByCode("6945"),
          currency: "CHF",
          exchangeRate: 1,
          debit: 0n,
          credit: 1n,
          description: null,
        },
      ]);
    });

    test("debits a negative difference to the rounding differences in the base currency", async () => {
      const journalPostings = await salaryPostings({ currency: "EUR", exchangeRate: 0.9304 });

      const entry = await book({ postings: journalPostings, balance: -1n });

      expect(await postingsOfEntry(entry.id)).toEqual([
        ...journalPostings.map((posting) => ({ ...posting, description: null })),
        {
          accountId: await accountIdByCode("6945"),
          currency: "CHF",
          exchangeRate: 1,
          debit: 1n,
          credit: 0n,
          description: null,
        },
      ]);
    });

    test("cannot balance an entry with the wrong difference", async () => {
      const journalPostings = await salaryPostings({ currency: "EUR", exchangeRate: 0.9302 });

      await expect(book({ postings: journalPostings, balance: -1n })).rejects.toThrow();
    });
  });

  describe("linkIssueJournal", () => {
    test("links the entry to the batch as its issue", async () => {
      const entry = await book({
        postings: await salaryPostings({ currency: "CHF", exchangeRate: 1 }),
      });

      const links = await db
        .select({
          organizationId: batchJournalEntries.organizationId,
          batchId: batchJournalEntries.batchId,
          journalEntryId: batchJournalEntries.journalEntryId,
          type: batchJournalEntries.type,
        })
        .from(batchJournalEntries)
        .where(eq(batchJournalEntries.batchId, batchId));

      expect(links).toEqual([
        {
          organizationId,
          batchId,
          journalEntryId: entry.id,
          type: BatchJournalEntryType.ISSUE,
        },
      ]);
    });

    test("cannot link a second issue to the same batch", async () => {
      await book({ postings: await salaryPostings({ currency: "CHF", exchangeRate: 1 }) });

      await expect(
        book({ postings: await salaryPostings({ currency: "CHF", exchangeRate: 1 }) }),
      ).rejects.toThrow();
    });
  });
});
