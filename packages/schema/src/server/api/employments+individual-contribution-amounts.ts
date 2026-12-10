import * as z from "zod";
import { BigIntCodec, DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

const {
  SelectIndividualContributionAmountsSchema,
  InsertIndividualContributionAmountsSchema,
  UpdateIndividualContributionAmountsSchema,
  FilterIndividualContributionAmountsSchema,
} = RecordsSchema.Payroll.IndividualContributionAmountsSchema;

export const IndividualContributionAmountResponseSchema = withAuditFieldsCodecs(
  SelectIndividualContributionAmountsSchema,
).extend({
  startOn: DateCodec,
  endOn: DateCodec.nullable(),
  amount: BigIntCodec,
});

export const GetIndividualContributionAmountsResponseSchema = z.strictObject({
  data: z.array(IndividualContributionAmountResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetIndividualContributionAmountResponseSchema = z.strictObject({
  amount: IndividualContributionAmountResponseSchema.nullish(),
});
export const CreateIndividualContributionAmountResponseSchema = z.strictObject({
  amount: IndividualContributionAmountResponseSchema,
});
export const UpdateIndividualContributionAmountResponseSchema =
  CreateIndividualContributionAmountResponseSchema;

export const GetIndividualContributionAmountsRequestSchema =
  SelectIndividualContributionAmountsSchema;
export const CreateIndividualContributionAmountRequestSchema =
  InsertIndividualContributionAmountsSchema.extend({
    startOn: DateCodec,
    endOn: DateCodec.nullish(),
    amount: BigIntCodec,
  });
export const GetIndividualContributionAmountsFiltersSchema =
  FilterIndividualContributionAmountsSchema;
export const GetIndividualContributionAmountsFiltersQuerySchema =
  GetIndividualContributionAmountsFiltersSchema.extend({
    includeEnded: z.stringbool().optional(),
  });

export const UpdateIndividualContributionAmountRequestSchema =
  UpdateIndividualContributionAmountsSchema.extend({
    startOn: DateCodec.optional(),
    endOn: DateCodec.nullish(),
    amount: BigIntCodec.optional(),
  });
