import { assertArrayExactlyOne, assertNonNullish } from "@usenullish/nullish-common";
import { insertMany, type Tx, withOrderedValue } from "@usenullish/nullish-db";
import {
  BatchJournalEntryType,
  DbSchema,
  EXCHANGE_RATE_ONE,
  SystemAccountPurpose,
} from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";
import * as z from "zod";
import { buildPosting } from "./_postings";

type Batch = Records["Payroll"]["Batches"]["Select"];
type JournalEntry = Records["Ledger"]["JournalEntries"]["Select"];
type InsertPosting = typeof postingsTable.$inferInsert;

export type JournalInsertPosting = Required<
  Pick<InsertPosting, "accountId" | "currency" | "exchangeRate" | "debit" | "credit">
>;

const postingsTable = DbSchema.Ledger.Journal.PostingsSchema;
const systemAccountsTable = DbSchema.Ledger.SystemAccounts.SystemAccountsSchema;
const batchJournalEntriesTable = DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema;

const SystemAccountSchema = z.strictObject({
  purpose: RecordsSchema.Ledger.SystemAccountsSchema.SelectSystemAccountsSchema.shape.purpose,
  accountId: RecordsSchema.Ledger.SystemAccountsSchema.SelectSystemAccountsSchema.shape.accountId,
});

export type SystemAccounts = z.infer<typeof SystemAccountSchema>[];

export const listSystemAccounts = async ({
  tx,
  organizationId,
}: {
  tx: Tx;
  organizationId: Batch["organizationId"];
}): Promise<SystemAccounts> => {
  const rows = await tx
    .select({ purpose: systemAccountsTable.purpose, accountId: systemAccountsTable.accountId })
    .from(systemAccountsTable)
    .where(eq(systemAccountsTable.organizationId, organizationId));

  return rows.map((row) => SystemAccountSchema.parse(row));
};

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
