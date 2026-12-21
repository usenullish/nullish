import { createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { EmploymentAggregatesSchema } from "../../../db/schemas/payroll/employment-aggregates";
import { EmploymentAggregateContribution } from "../../../db/constants/contributions";
import { refineCurrencyValue } from "../../../db/_refine";

export const SelectEmploymentAggregatesSchema = createSelectSchema(EmploymentAggregatesSchema, {
  contribution: z.enum(EmploymentAggregateContribution),
  base: refineCurrencyValue,
  amount: refineCurrencyValue,
});
