import * as z from "zod";
import { BigIntCodec, DateCodec, DateStringCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { CompositesSchema } from "../../composites";
import { ContributionRateType } from "../../composites/schemas/contribution-rate-summaries";
import { withAuditFieldsCodecs } from "./_audit";
import { PaginationResponseSchema } from "../common/query";
import { StatutoryAdminCostRatesResponseSchema } from "./statutory-admin-cost-rates";

const { SelectStatutoryContributionRatesSchema, SelectOrganizationContributionRatesSchema } =
  RecordsSchema.Payroll.ContributionRatesSchema;

export const StatutoryContributionRateResponseSchema =
  SelectStatutoryContributionRatesSchema.extend({
    startOn: DateCodec,
    endOn: DateCodec.nullable(),
    annualMaxSalary: BigIntCodec.nullable(),
    retireeAnnualExemption: BigIntCodec.nullable(),
    smallSalaryAnnualLimit: BigIntCodec.nullable(),
  });

export const ContributionRateSummarySchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal(ContributionRateType.STATUTORY),
    rate: StatutoryContributionRateResponseSchema,
  }),
  z.strictObject({
    type: z.literal(ContributionRateType.ORGANIZATION),
    rate: withAuditFieldsCodecs(SelectOrganizationContributionRatesSchema).extend({
      startOn: DateCodec,
      endOn: DateCodec.nullable(),
      annualMinSalary: BigIntCodec.nullable(),
      annualMaxSalary: BigIntCodec.nullable(),
    }),
  }),
  z.strictObject({
    type: z.literal(ContributionRateType.ADMIN_COST),
    rate: StatutoryAdminCostRatesResponseSchema,
  }),
]);

export const GetContributionRateSummariesResponseSchema = z.strictObject({
  data: z.array(ContributionRateSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});

export const GetContributionRateSummariesFiltersSchema =
  CompositesSchema.ContributionRateSummariesSchema.FilterContributionRateSummariesSchema.extend({
    endsFrom: DateCodec.optional(),
  });

export const GetContributionRateSummariesFiltersQuerySchema =
  CompositesSchema.ContributionRateSummariesSchema.FilterContributionRateSummariesSchema.extend({
    endsFrom: DateStringCodec.optional(),
  });
