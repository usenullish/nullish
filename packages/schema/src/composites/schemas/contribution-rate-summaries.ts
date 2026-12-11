import * as z from "zod";
import { RecordsSchema } from "../../records";

// Which table a contribution rate comes from: the rates set by law, the organization's contracts or
// the admin costs its fund charges on the rates set by law
export enum ContributionRateType {
  STATUTORY = "statutory",
  ORGANIZATION = "organization",
  ADMIN_COST = "admin_cost",
}

export const SelectContributionRateSummariesSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal(ContributionRateType.STATUTORY),
    rate: RecordsSchema.Payroll.ContributionRatesSchema.SelectStatutoryContributionRatesSchema,
  }),
  z.strictObject({
    type: z.literal(ContributionRateType.ORGANIZATION),
    rate: RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema,
  }),
  z.strictObject({
    type: z.literal(ContributionRateType.ADMIN_COST),
    rate: RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.SelectStatutoryAdminCostRatesSchema,
  }),
]);

export const FilterContributionRateSummariesSchema = z.strictObject({
  endsFrom:
    RecordsSchema.Payroll.ContributionRatesSchema.SelectStatutoryContributionRatesSchema.shape.startOn.optional(),
  contribution: z
    .union([
      RecordsSchema.Payroll.ContributionRatesSchema.SelectStatutoryContributionRatesSchema.shape
        .contribution,
      RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema.shape
        .contribution,
    ])
    .optional(),
});
