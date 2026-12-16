import * as z from "zod";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";
import { SalaryCertificateAttributesResponseSchema } from "./salary-certificate-attributes";

export const SalaryCertificateResponseSchema = withAuditFieldsCodecs(
  RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema,
);

export const SalaryCertificateSummarySchema = z.strictObject({
  certificate: SalaryCertificateResponseSchema,
  attributes: SalaryCertificateAttributesResponseSchema.nullable(),
});

export const GetSalaryCertificateSummariesResponseSchema = z.strictObject({
  data: z.array(SalaryCertificateSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});
