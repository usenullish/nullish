import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import { ibanFormatCheck } from "../_bank";
import { employeeIdCascadeReference } from "./employees";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { timestamp } from "../_temporal";
import { UniqueConstraint } from "../../constants/constraints";

export const EmployeeBankRelationsSchema = PayrollSchema.table(
  "bank_relations",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employeeId: employeeIdCascadeReference(),
    // Technically we do not need the name but as for core.bank_relations
    // we require one for presentation.
    name: pg.text().notNull(),
    iban: pg.text().notNull(),
    // The name on the account when it is not the employee's own, e.g. a joint account
    accountHolder: pg.text(),
    disabledAt: timestamp(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "bank_relations",
    }),
    pg.index("bank_relations_employee_idx").on(table.employeeId),
    pg
      .uniqueIndex(UniqueConstraint.BANK_RELATIONS_EMPLOYEE_ACTIVE_UIDX)
      .on(table.employeeId)
      .where(sql`${table.disabledAt} IS NULL`),
    pg.check("bank_relations_iban_format", ibanFormatCheck(table.iban)),
    pg.check("bank_relations_account_holder_not_blank", sql`btrim(${table.accountHolder}) <> ''`),
  ],
);

export const employeeBankRelationIdReferenceOptional = () =>
  pg.uuid().references(() => EmployeeBankRelationsSchema.id);
