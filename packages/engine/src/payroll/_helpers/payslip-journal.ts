import type { Tx } from "@usenullish/nullish-db";
import { insertMany } from "@usenullish/nullish-db";
import { DbSchema, PayslipJournalEntryType } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { assertArrayExactlyOne } from "@usenullish/nullish-common";

type InsertPayslipJournalEntry = Records["Payroll"]["PayslipJournal"]["Insert"];

export const linkPayslipJournal = async ({
  organizationId,
  journalEntryId,
  payslipId,
  entryType,
  tx,
}: {
  organizationId: InsertPayslipJournalEntry["organizationId"];
  journalEntryId: InsertPayslipJournalEntry["journalEntryId"];
  payslipId: InsertPayslipJournalEntry["payslipId"];
  entryType: PayslipJournalEntryType;
  tx: Tx;
}): Promise<void> => {
  const links = await insertMany({
    tx,
    table: DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema,
    values: [{ organizationId, payslipId, journalEntryId, type: entryType }],
    returningSchema: RecordsSchema.Payroll.PayslipJournalSchema.SelectPayslipJournalEntriesSchema,
  });

  assertArrayExactlyOne(links);
};
