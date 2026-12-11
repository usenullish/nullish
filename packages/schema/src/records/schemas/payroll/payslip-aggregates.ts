import { createSelectSchema } from "drizzle-orm/zod";
import { PayslipAggregatesSchema } from "../../../db/schemas/payroll/payslip-aggregates";
import { refineCurrencyValue } from "../../../db/_refine";

export const SelectPayslipAggregatesSchema = createSelectSchema(PayslipAggregatesSchema, {
  grossAmount: refineCurrencyValue,
  toPayAmount: refineCurrencyValue,
});
