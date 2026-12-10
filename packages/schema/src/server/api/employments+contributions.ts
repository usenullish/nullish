import * as z from "zod";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

const { SelectEmploymentContributionsSchema, InsertEmploymentContributionsSchema } =
  RecordsSchema.Payroll.EmploymentContributionsSchema;

export const EmploymentContributionResponseSchema = withAuditFieldsCodecs(
  SelectEmploymentContributionsSchema,
);

export const GetEmploymentContributionsResponseSchema = z.strictObject({
  data: z.array(EmploymentContributionResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const CreateEmploymentContributionResponseSchema = z.strictObject({
  contribution: EmploymentContributionResponseSchema,
});

export const GetEmploymentContributionsRequestSchema = SelectEmploymentContributionsSchema;
export const CreateEmploymentContributionRequestSchema = InsertEmploymentContributionsSchema;
