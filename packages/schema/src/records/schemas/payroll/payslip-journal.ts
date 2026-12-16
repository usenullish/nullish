import { createInsertSchema, createSelectSchema } from "drizzle-orm/zod";
import { PayslipJournalEntriesSchema } from "../../../db/schemas/payroll/payslip-journal";
import { INSERT_OMIT_FIELDS } from "../../../primitives";
import { PayslipJournalEntryType } from "../../../db";
import * as z from "zod";

// Drizzle does not correctly infer the enum
const refinePayslipJournalEntryTypeEnums = {
  type: z.enum(PayslipJournalEntryType),
};

export const SelectPayslipJournalEntriesSchema = createSelectSchema(
  PayslipJournalEntriesSchema,
  refinePayslipJournalEntryTypeEnums,
);
export const InsertPayslipJournalEntriesSchema = createInsertSchema(
  PayslipJournalEntriesSchema,
  refinePayslipJournalEntryTypeEnums,
).omit(INSERT_OMIT_FIELDS);
// Update is disallowed for payslip journal entries, only inserts
