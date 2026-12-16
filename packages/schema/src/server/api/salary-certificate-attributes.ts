import * as z from "zod";
import { RecordsSchema } from "../../records";
import { withAuditFieldsCodecs } from "./_audit";

const { SelectSalaryCertificateAttributesSchema, UpdateSalaryCertificateAttributesSchema } =
  RecordsSchema.Payroll.SalaryCertificatesSchema;

export const SalaryCertificateAttributesResponseSchema = withAuditFieldsCodecs(
  SelectSalaryCertificateAttributesSchema,
);

export const GetSalaryCertificateAttributesResponseSchema = z.strictObject({
  attributes: SalaryCertificateAttributesResponseSchema.nullish(),
});

export const UpdateSalaryCertificateAttributesResponseSchema = z.strictObject({
  attributes: SalaryCertificateAttributesResponseSchema,
});

export const GetSalaryCertificateAttributesRequestSchema = SelectSalaryCertificateAttributesSchema;

export const UpdateSalaryCertificateAttributesRequestSchema =
  UpdateSalaryCertificateAttributesSchema;
