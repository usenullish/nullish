import * as z from "zod";
import { SelectOrganizationContactsSchema } from "../../records/schemas/core/contacts";
import { SelectOrganizationsSchema } from "../../records/schemas/core/organizations";
import { SelectSalaryCertificatesSchema } from "../../records/schemas/payroll/salary-certificates";
import { JobPayloadSchema } from "./common";
import { createScheduledJobStateSchema } from "../_builders";
import { DefaultTemplateLanguage } from "../../db/constants/documents";
import { PdfSalaryCertificatesOutput } from "../_constants";

export const PdfSalaryCertificatesPayloadSchema = z.strictObject({
  ...JobPayloadSchema.shape,
  organizationId: SelectOrganizationsSchema.shape.id,
  year: SelectSalaryCertificatesSchema.shape.year,
  employeeIds: z.array(SelectSalaryCertificatesSchema.shape.employeeId).min(1),
  contactId: SelectOrganizationContactsSchema.shape.id.describe(
    "The contact of the organization responsible for the salary certificates, with a phone number",
  ),
  language: z
    .enum(DefaultTemplateLanguage)
    .describe("The language of the default template provided by Nullish"),
  output: z
    .enum(PdfSalaryCertificatesOutput)
    .describe("One PDF with every certificate, or one PDF per certificate in a zip"),
});

export const PdfSalaryCertificatesResultSchema = z.strictObject({
  documentId: z.uuid(),
});

export const PdfSalaryCertificatesJobStateSchema = createScheduledJobStateSchema({
  schema: PdfSalaryCertificatesResultSchema,
});
