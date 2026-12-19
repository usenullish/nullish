import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { organizationReadonlyPolicies } from "../_policies";
import { currencyValue } from "../_currency";
import { employmentIdCascadeReference } from "./employments";
import { EmploymentAggregateContribution } from "../../constants/contributions";

export const employmentAggregateContribution = PayrollSchema.enum(
  "employment_aggregate_contribution",
  EmploymentAggregateContribution,
);

/**
 * The yearly totals of an employment per contribution, added up by a trigger when a payslip is issued.
 */
export const EmploymentAggregatesSchema = PayrollSchema.table(
  "employment_aggregates",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employmentId: employmentIdCascadeReference(),
    year: pg.integer().notNull(),
    // An employee who retires during the year and keeps working is declared on two lines
    // (SVA Zürich, Anleitung zur Lohndeklaration 2026, Freibetrag für Mitarbeitende über Referenzalter)
    afterRetirement: pg.boolean().notNull(),
    contribution: employmentAggregateContribution().notNull(),
    // The code of the contract, see organization_contribution_rates
    code: pg.text(),
    // Payslips base and amount summed
    // Paid by the employee and the employer together
    base: currencyValue().notNull().default(0n),
    amount: currencyValue().notNull().default(0n),
  },
  (table) => [
    ...organizationReadonlyPolicies({
      organizationId: table.organizationId,
      tableName: "employment_aggregates",
    }),
    pg
      .unique("employment_aggregates_employment_year_contribution_uq")
      .on(table.employmentId, table.year, table.afterRetirement, table.contribution, table.code)
      .nullsNotDistinct(),
    pg.index("employment_aggregates_org_year_idx").on(table.organizationId, table.year),
  ],
);
