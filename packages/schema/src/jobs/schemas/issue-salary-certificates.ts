import * as z from "zod";
import { SelectOrganizationsSchema } from "../../records/schemas/core/organizations";
import { SelectSalaryCertificatesSchema } from "../../records/schemas/payroll/salary-certificates";
import { EmptyJobResultSchema, JobPayloadSchema } from "./common";
import { createScheduledJobStateSchema } from "../_builders";

export const IssueSalaryCertificatesPayloadSchema = z.strictObject({
  ...JobPayloadSchema.shape,
  organizationId: SelectOrganizationsSchema.shape.id,
  year: SelectSalaryCertificatesSchema.shape.year,
  salaryCertificateIds: z.array(SelectSalaryCertificatesSchema.shape.id).min(1),
});

export const IssueSalaryCertificatesResultSchema = EmptyJobResultSchema;

export const IssueSalaryCertificatesJobStateSchema = createScheduledJobStateSchema({
  schema: IssueSalaryCertificatesResultSchema,
});
