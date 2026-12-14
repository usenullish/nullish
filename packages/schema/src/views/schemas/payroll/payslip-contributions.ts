import { createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { PayslipContributionsView } from "../../../db/views/payroll/payslip-contributions";
import {
  ContributionAmountMethod,
  PayslipContributionPayer,
  PayslipContributionType,
} from "../../../db/constants/contributions";
import { refineCurrencyValue } from "../../../db/_refine";
import { SelectStatutoryContributionRatesSchema } from "../../../records/schemas/payroll/contribution-rates";

export const SelectPayslipContributionsView = createSelectSchema(PayslipContributionsView).extend({
  type: z.enum(PayslipContributionType),
  contribution: z.string(),
  payer: z.enum(PayslipContributionPayer),
  amountMethod: z.enum(ContributionAmountMethod).nullable(),
  rate: SelectStatutoryContributionRatesSchema.shape.rate.nullable(),
  base: refineCurrencyValue.nullable(),
  amount: refineCurrencyValue,
});
