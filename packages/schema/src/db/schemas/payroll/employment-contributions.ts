import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { employmentIdCascadeReference } from "./employments";
import { organizationContribution } from "./organization-contribution-rates";
import { UniqueConstraint } from "../../constants/constraints";

/**
 * The contributions an employment is subject to, each with the code of its contract if it has one,
 * e.g. AHV without code, the non-occupational accident insurance "A1" (deducted from the salary) or
 * "A2" (paid by the employer), and the sickness insurance "A1". An employment pays the rates of the
 * same contribution and code. It can have more than one code of the same contribution, e.g. the
 * sickness insurance "A1" and the supplementary maternity insurance "A2".
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.5 Versicherungscodes
 */
export const EmploymentContributionsSchema = PayrollSchema.table(
  "employment_contributions",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employmentId: employmentIdCascadeReference(),
    contribution: organizationContribution().notNull(),
    // The code of the contract the employment is insured in, matching the code of its rates
    // (see organization_contribution_rates.code)
    code: pg.text(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "employment_contributions",
    }),
    pg
      .unique(UniqueConstraint.EMPLOYMENT_CONTRIBUTIONS_UNIQUE)
      .on(table.employmentId, table.contribution, table.code)
      .nullsNotDistinct(),
  ],
);
