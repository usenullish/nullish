import * as z from "zod";
import { BigIntCodec, DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

const {
  SelectOrganizationContributionRatesSchema,
  InsertOrganizationContributionRatesSchema,
  UpdateOrganizationContributionRatesSchema,
} = RecordsSchema.Payroll.ContributionRatesSchema;

const withCodecs = <T extends z.ZodRawShape>(schema: z.ZodObject<T>) =>
  schema.extend({
    startOn: DateCodec,
    endOn: DateCodec.nullable(),
    annualMinSalary: BigIntCodec.nullable(),
    annualMaxSalary: BigIntCodec.nullable(),
  });

const withOptionalCodecs = <T extends z.ZodRawShape>(schema: z.ZodObject<T>) =>
  schema.extend({
    startOn: DateCodec.optional(),
    endOn: DateCodec.nullish(),
    annualMinSalary: BigIntCodec.nullish(),
    annualMaxSalary: BigIntCodec.nullish(),
  });

export const OrganizationContributionRatesResponseSchema = withCodecs(
  withAuditFieldsCodecs(SelectOrganizationContributionRatesSchema),
);

export const GetOrganizationContributionRatesResponseSchema = z.strictObject({
  data: z.array(OrganizationContributionRatesResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetOrganizationContributionRateResponseSchema = z.strictObject({
  rate: OrganizationContributionRatesResponseSchema.nullish(),
});
export const CreateOrganizationContributionRateResponseSchema = z.strictObject({
  rate: OrganizationContributionRatesResponseSchema,
});
export const UpdateOrganizationContributionRateResponseSchema =
  CreateOrganizationContributionRateResponseSchema;

export const GetOrganizationContributionRatesRequestSchema = withCodecs(
  SelectOrganizationContributionRatesSchema,
);
export const CreateOrganizationContributionRateRequestSchema =
  InsertOrganizationContributionRatesSchema.extend({
    startOn: DateCodec,
    endOn: DateCodec.nullish(),
    annualMinSalary: BigIntCodec.nullish(),
    annualMaxSalary: BigIntCodec.nullish(),
  });
export const UpdateOrganizationContributionRateRequestSchema = withOptionalCodecs(
  UpdateOrganizationContributionRatesSchema,
);
