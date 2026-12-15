import { createInsertSchema, createSelectSchema } from "drizzle-orm/zod";
import { BatchJournalEntriesSchema } from "../../../db/schemas/payroll/batch-journal";
import { INSERT_OMIT_FIELDS } from "../../../primitives";
import { BatchJournalEntryType } from "../../../db";
import * as z from "zod";

// Drizzle does not correctly infer the enum
const refineBatchJournalEntryTypeEnums = {
  type: z.enum(BatchJournalEntryType),
};

export const SelectBatchJournalEntriesSchema = createSelectSchema(
  BatchJournalEntriesSchema,
  refineBatchJournalEntryTypeEnums,
);
export const InsertBatchJournalEntriesSchema = createInsertSchema(
  BatchJournalEntriesSchema,
  refineBatchJournalEntryTypeEnums,
).omit(INSERT_OMIT_FIELDS);
// Update is disallowed for batch journal entries, only inserts
