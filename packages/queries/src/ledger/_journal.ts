import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { insertMany, type Tx, withOrderedInsert } from "@usenullish/nullish-db";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";

type SelectCompositesJournal = Composites["Journal"]["Select"];
type InsertCompositesJournal = Composites["Journal"]["Insert"];

const journalEntriesTable = DbSchema.Ledger.Journal.JournalEntriesSchema;
const postingsTable = DbSchema.Ledger.Journal.PostingsSchema;

export const insertJournal = async ({
  tx,
  values: { postings, entry },
}: {
  tx: Tx;
  values: {
    entry: InsertCompositesJournal["entry"] &
      Pick<SelectCompositesJournal["entry"], "organizationId"> &
      Partial<Pick<SelectCompositesJournal["entry"], "migrated">>;
    postings: Omit<Records["Ledger"]["Postings"]["Insert"], "journalEntryId">[];
  };
}): Promise<SelectCompositesJournal> => {
  const entries = await insertMany({
    tx,
    table: journalEntriesTable,
    values: entry,
    returningSchema: RecordsSchema.Ledger.JournalEntriesSchema.SelectJournalEntriesSchema,
  });

  assertArrayExactlyOne(entries);

  const [txEntry] = entries;

  const txPostings = await tx
    .insert(postingsTable)
    .values(
      // The postings are listed by creation date, which would be the same for all those of a transaction.
      // Similar approach as for invoices lines.
      withOrderedInsert({
        values: postings.map((posting) => ({
          ...posting,
          organizationId: txEntry.organizationId,
          journalEntryId: txEntry.id,
        })),
        createdAt: txEntry.createdAt,
      }),
    )
    .returning();

  return CompositesSchema.JournalSchema.SelectJournalSchema.parse({
    entry: txEntry,
    postings: txPostings,
  });
};
