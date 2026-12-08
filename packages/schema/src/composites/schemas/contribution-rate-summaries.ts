import * as z from "zod";
import { RecordsSchema } from "../../records";

// Which table a contribution rate comes from: the rates set by law or the organization's contracts
export enum ContributionRateType {
  STATUTORY = "statutory",
  ORGANIZATION = "organization",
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
]);

export const FilterContributionRateSummariesSchema = z.strictObject({
  validFrom:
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
