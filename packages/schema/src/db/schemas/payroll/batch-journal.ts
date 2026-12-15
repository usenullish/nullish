import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { batchIdCascadeReference } from "./batches";
import { organizationIdReference } from "../core/organizations";
import { journalEntryIdReference } from "../ledger/journal";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import * as pg from "drizzle-orm/pg-core";
import { BatchJournalEntryType } from "../../constants/batch-journal";

export const batchJournalEntryType = PayrollSchema.enum(
  "batch_journal_entry_type",
  BatchJournalEntryType,
);

export const BatchJournalEntriesSchema = PayrollSchema.table(
  "batch_journal_entries",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    batchId: batchIdCascadeReference(),
    journalEntryId: journalEntryIdReference(),
    type: batchJournalEntryType().notNull(),
    ...auditFields(),
  },
  (table) => [
    pg.uniqueIndex("batch_journal_entries_batch_type_uidx").on(table.batchId, table.type),
    pg.index("batch_journal_entries_journal_entry_idx").on(table.journalEntryId),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "batch_journal_entries",
    }),
  ],
);
