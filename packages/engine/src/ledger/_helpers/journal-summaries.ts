import type { Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { eq, inArray } from "drizzle-orm";

type Journal = Composites["Journal"]["Select"];
type JournalSummary = Composites["JournalSummaries"]["Select"];

export const loadJournalSummaries = async ({
  tx,
  journals,
}: {
  tx: Tx;
  journals: [Journal, ...Journal[]];
}): Promise<JournalSummary[]> => {
  const invoiceJournalTable = DbSchema.Billing.InvoiceJournal.InvoiceJournalEntriesSchema;
  const periodJournalTable = DbSchema.Ledger.PeriodJournal.PeriodJournalEntriesSchema;
  const movementJournalTable = DbSchema.Banking.MovementJournal.MovementJournalEntriesSchema;
  const movementsTable = DbSchema.Banking.Movements.MovementsSchema;
  const batchJournalTable = DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema;
  const payslipJournalTable = DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema;
  const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
  const postingManualVatPostingsTable =
    DbSchema.Ledger.PostingManualVatPostings.PostingManualVatPostingsSchema;
  const postingsTable = DbSchema.Ledger.Journal.PostingsSchema;

  const journalEntryIds = journals.map(({ entry: { id } }) => id);

  const invoiceJournals = await tx
    .select({
      journalEntryId: invoiceJournalTable.journalEntryId,
      invoiceId: invoiceJournalTable.invoiceId,
      type: invoiceJournalTable.type,
    })
    .from(invoiceJournalTable)
    .where(inArray(invoiceJournalTable.journalEntryId, journalEntryIds));

  const invoiceJournalByEntryId = new Map(
    invoiceJournals.map(({ journalEntryId, ...invoiceJournal }) => [
      journalEntryId,
      invoiceJournal,
    ]),
  );

  const periodJournals = await tx
    .select({
      journalEntryId: periodJournalTable.journalEntryId,
      periodId: periodJournalTable.periodId,
      type: periodJournalTable.type,
    })
    .from(periodJournalTable)
    .where(inArray(periodJournalTable.journalEntryId, journalEntryIds));

  const periodJournalByEntryId = new Map(
    periodJournals.map(({ journalEntryId, ...periodJournal }) => [journalEntryId, periodJournal]),
  );

  const movementJournals = await tx
    .select({
      journalEntryId: movementJournalTable.journalEntryId,
      movementId: movementJournalTable.movementId,
      bankRelationId: movementsTable.bankRelationId,
    })
    .from(movementJournalTable)
    .innerJoin(movementsTable, eq(movementsTable.id, movementJournalTable.movementId))
    .where(inArray(movementJournalTable.journalEntryId, journalEntryIds));

  const movementJournalByEntryId = new Map(
    movementJournals.map(({ journalEntryId, ...movementJournal }) => [
      journalEntryId,
      movementJournal,
    ]),
  );

  const batchJournals = await tx
    .select({
      journalEntryId: batchJournalTable.journalEntryId,
      batchId: batchJournalTable.batchId,
      type: batchJournalTable.type,
    })
    .from(batchJournalTable)
    .where(inArray(batchJournalTable.journalEntryId, journalEntryIds));

  const batchJournalByEntryId = new Map(
    batchJournals.map(({ journalEntryId, ...batchJournal }) => [journalEntryId, batchJournal]),
  );

  const payslipJournals = await tx
    .select({
      journalEntryId: payslipJournalTable.journalEntryId,
      payslipId: payslipJournalTable.payslipId,
      batchId: payslipsTable.batchId,
      type: payslipJournalTable.type,
    })
    .from(payslipJournalTable)
    .innerJoin(payslipsTable, eq(payslipsTable.id, payslipJournalTable.payslipId))
    .where(inArray(payslipJournalTable.journalEntryId, journalEntryIds));

  const payslipJournalByEntryId = new Map(
    payslipJournals.map(({ journalEntryId, ...payslipJournal }) => [
      journalEntryId,
      payslipJournal,
    ]),
  );

  const vatPostings = await tx
    .select({
      journalEntryId: postingsTable.journalEntryId,
      postingId: postingManualVatPostingsTable.postingId,
      vatPostingId: postingManualVatPostingsTable.vatPostingId,
    })
    .from(postingManualVatPostingsTable)
    .innerJoin(postingsTable, eq(postingsTable.id, postingManualVatPostingsTable.postingId))
    .where(inArray(postingsTable.journalEntryId, journalEntryIds));

  // A simple entry always shows its debit first, then its credit, whatever order they were entered in,
  // so that lists stay consistent. An entry with more postings shows them in the order they were
  // created, i.e. as the user entered them.
  const orderPostings = (postings: Journal["postings"]): Journal["postings"] =>
    postings.length === 2
      ? postings.toSorted((a, b) => Number(b.debit > 0n) - Number(a.debit > 0n))
      : postings;

  return journals.map(({ postings, entry, ...journal }) =>
    CompositesSchema.JournalSummariesSchema.SelectJournalSummariesSchema.parse({
      ...journal,
      entry,
      postings: orderPostings(postings),
      invoiceJournal: invoiceJournalByEntryId.get(entry.id) ?? null,
      periodJournal: periodJournalByEntryId.get(entry.id) ?? null,
      movementJournal: movementJournalByEntryId.get(entry.id) ?? null,
      batchJournal: batchJournalByEntryId.get(entry.id) ?? null,
      payslipJournal: payslipJournalByEntryId.get(entry.id) ?? null,
      vatPostings: vatPostings
        .filter(({ journalEntryId }) => journalEntryId === entry.id)
        .map(({ postingId, vatPostingId }) => ({ postingId, vatPostingId })),
    }),
  );
};
