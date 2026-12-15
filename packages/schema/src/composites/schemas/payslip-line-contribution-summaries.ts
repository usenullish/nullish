import * as z from "zod";
import { ViewsSchema } from "../../views";

const { SelectPayslipLinesContributionsView, FilterPayslipLinesContributionsView } =
  ViewsSchema.Payroll.PayslipLinesContributionsView;

const PayerSchema = z.strictObject({
  id: SelectPayslipLinesContributionsView.shape.id.nullable(),
  amount: SelectPayslipLinesContributionsView.shape.amount.nullable(),
  createdAt: SelectPayslipLinesContributionsView.shape.createdAt.nullable(),
  updatedAt: SelectPayslipLinesContributionsView.shape.updatedAt.nullable(),
  version: SelectPayslipLinesContributionsView.shape.version.nullable(),
});

export const SelectPayslipLineContributionSummariesSchema =
  SelectPayslipLinesContributionsView.pick({
    type: true,
    wageTypeId: true,
    quantity: true,
    unitPrice: true,
    contributionType: true,
    contribution: true,
    rate: true,
    base: true,
  }).extend({
    employee: PayerSchema,
    employer: PayerSchema,
  });

export const FilterPayslipLineContributionSummariesSchema = FilterPayslipLinesContributionsView;
