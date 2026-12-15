import { assertArrayExactlyOne, assertNonNullish } from "@usenullish/nullish-common";
import { insertMany, type Tx, withOrderedInsert, withOrderedValue } from "@usenullish/nullish-db";
import {
  BatchJournalEntryType,
  DbSchema,
  EXCHANGE_RATE_ONE,
  SystemAccountPurpose,
} from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";
import { buildPosting } from "./_postings";

type Batch = Records["Payroll"]["Batches"]["Select"];
type JournalEntry = Records["Ledger"]["JournalEntries"]["Select"];
type InsertPosting = typeof postingsTable.$inferInsert;

export type JournalInsertPosting = Required<
  Pick<InsertPosting, "accountId" | "currency" | "exchangeRate" | "debit" | "credit">
>;

const journalEntriesTable = DbSchema.Ledger.Journal.JournalEntriesSchema;
const postingsTable = DbSchema.Ledger.Journal.PostingsSchema;
const systemAccountsTable = DbSchema.Ledger.SystemAccounts.SystemAccountsSchema;
const batchJournalEntriesTable = DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema;

export const listSystemAccounts = ({
  tx,
  organizationId,
}: {
  tx: Tx;
  organizationId: Batch["organizationId"];
}) =>
  tx
    .select({ purpose: systemAccountsTable.purpose, accountId: systemAccountsTable.accountId })
    .from(systemAccountsTable)
    .where(eq(systemAccountsTable.organizationId, organizationId));

export type SystemAccounts = Awaited<ReturnType<typeof listSystemAccounts>>;

export const systemAccountId = ({
  systemAccounts,
  purpose,
}: {
  systemAccounts: SystemAccounts;
  purpose: SystemAccountPurpose;
}): InsertPosting["accountId"] => {
  const account = systemAccounts.find((systemAccount) => systemAccount.purpose === purpose);

  assertNonNullish(account, `The organization has no ${purpose} system account`);

  return account.accountId;
};

// TODO: should we refactor similar logic in migration/src/_helpers/journal.ts
// or the composite engine/src/ledger/composites/journal-summaries.ts
export const insertJournal = async ({
  tx,
  batch: { organizationId, endOn },
  postings,
}: {
  tx: Tx;
  batch: Batch;
  postings: [JournalInsertPosting, ...JournalInsertPosting[]];
}): Promise<JournalEntry> => {
  const entries = await insertMany({
    tx,
    table: journalEntriesTable,
    values: { organizationId, validOn: endOn, reference: null },
    returningSchema: RecordsSchema.Ledger.JournalEntriesSchema.SelectJournalEntriesSchema,
  });

  assertArrayExactlyOne(entries);

  const [entry] = entries;

  await tx.insert(postingsTable).values(
    withOrderedInsert({
      values: postings.map((posting) => ({
        ...posting,
        organizationId,
        journalEntryId: entry.id,
        description: null,
      })),
      createdAt: entry.createdAt,
    }),
  );

  return entry;
};

export const insertPosting = async ({
  tx,
  entry: { id: journalEntryId, organizationId, createdAt },
  posting,
  index,
}: {
  tx: Tx;
  entry: JournalEntry;
  posting: JournalInsertPosting;
  index: number;
}): Promise<void> => {
  await insertMany({
    tx,
    table: postingsTable,
    values: withOrderedValue({
      value: { ...posting, organizationId, journalEntryId, description: null },
      createdAt,
      index,
    }),
    returningSchema: RecordsSchema.Ledger.PostingsSchema.SelectPostingsSchema,
  });
};

export const insertRoundingDifferencePosting = async ({
  tx,
  entry,
  index,
  systemAccounts,
  baseCurrency,
  balance,
}: {
  tx: Tx;
  entry: JournalEntry;
  index: number;
  systemAccounts: SystemAccounts;
  baseCurrency: JournalInsertPosting["currency"];
  balance: bigint;
}): Promise<void> => {
  await insertPosting({
    tx,
    entry,
    index,
    posting: buildPosting({
      accountId: systemAccountId({
        systemAccounts,
        purpose: SystemAccountPurpose.ROUNDING_DIFFERENCES,
      }),
      currency: baseCurrency,
      exchangeRate: EXCHANGE_RATE_ONE,
      amount: -balance,
    }),
  });
};

export const linkIssueJournal = async ({
  tx,
  batch: { id: batchId, organizationId },
  journalEntryId,
}: {
  tx: Tx;
  batch: Batch;
  journalEntryId: JournalEntry["id"];
}): Promise<void> => {
  const batchJournalEntries = await insertMany({
    tx,
    table: batchJournalEntriesTable,
    values: { organizationId, batchId, journalEntryId, type: BatchJournalEntryType.ISSUE },
    returningSchema: RecordsSchema.Payroll.BatchJournalSchema.SelectBatchJournalEntriesSchema,
  });

  assertArrayExactlyOne(batchJournalEntries);
};
