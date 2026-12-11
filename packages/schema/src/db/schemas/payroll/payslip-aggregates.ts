import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import { organizationReadonlyPolicies } from "../_policies";
import { currencyValue } from "../_currency";
import { payslipIdCascadeReference } from "./payslips";

/**
 * The aggregates of a payslip, computed by triggers and never written by the users: the gross is the
 * sum of its lines, and the amount to pay is the gross minus the contributions paid by the employee.
 */
export const PayslipAggregatesSchema = PayrollSchema.table(
  "payslip_aggregates",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    payslipId: payslipIdCascadeReference().unique(),
    grossAmount: currencyValue().notNull().default(0n),
    toPayAmount: currencyValue().notNull().default(0n),
  },
  (table) => [
    ...organizationReadonlyPolicies({
      organizationId: table.organizationId,
      tableName: "payslip_aggregates",
    }),
  ],
);
