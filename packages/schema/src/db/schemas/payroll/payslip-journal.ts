import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { payslipIdCascadeReference } from "./payslips";
import { organizationIdReference } from "../core/organizations";
import { journalEntryIdReference } from "../ledger/journal";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import * as pg from "drizzle-orm/pg-core";
import { PayslipJournalEntryType } from "../../constants/payslip-journal";

export const payslipJournalEntryType = PayrollSchema.enum(
  "payslip_journal_entry_type",
  PayslipJournalEntryType,
);

/**
 * The journal entries booking a payslip: its issue and its payment. One journal entry books several
 * payslips, e.g. the issue of all the payslips of a month or a payment of all of them at once.
 */
export const PayslipJournalEntriesSchema = PayrollSchema.table(
  "payslip_journal_entries",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    payslipId: payslipIdCascadeReference(),
    journalEntryId: journalEntryIdReference(),
    type: payslipJournalEntryType().notNull(),
    ...auditFields(),
  },
  (table) => [
    pg.uniqueIndex("payslip_journal_entries_payslip_type_uidx").on(table.payslipId, table.type),
    pg.index("payslip_journal_entries_journal_entry_idx").on(table.journalEntryId),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "payslip_journal_entries",
    }),
  ],
);
