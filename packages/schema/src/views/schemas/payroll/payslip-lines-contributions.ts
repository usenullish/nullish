import { createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { PayslipLinesContributionsView } from "../../../db/views/payroll/payslip-lines-contributions";
import { PayslipLineContributionType } from "../../../db/constants/contributions";
import { refineCurrencyValue } from "../../../db/_refine";
import { SelectPayslipLinesSchema } from "../../../records/schemas/payroll/payslips";
import { SelectPayslipContributionsView } from "./payslip-contributions";

export const SelectPayslipLinesContributionsView = createSelectSchema(
  PayslipLinesContributionsView,
).extend({
  type: z.enum(PayslipLineContributionType),
  wageTypeId: SelectPayslipLinesSchema.shape.wageTypeId.nullable(),
  quantity: SelectPayslipLinesSchema.shape.quantity.nullable(),
  unitPrice: SelectPayslipLinesSchema.shape.unitPrice.nullable(),
  contributionType: SelectPayslipContributionsView.shape.type.nullable(),
  contribution: SelectPayslipContributionsView.shape.contribution.nullable(),
  payer: SelectPayslipContributionsView.shape.payer.nullable(),
  amountMethod: SelectPayslipContributionsView.shape.amountMethod,
  rate: SelectPayslipContributionsView.shape.rate,
  base: SelectPayslipContributionsView.shape.base,
  amount: refineCurrencyValue,
});

export const FilterPayslipLinesContributionsView = z.strictObject({
  type: SelectPayslipLinesContributionsView.shape.type.optional(),
});
