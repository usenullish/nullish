import * as z from "zod";
import { RecordsSchema } from "../../records";

const { SelectSalaryCertificatesSchema, SelectSalaryCertificateAttributesSchema } =
  RecordsSchema.Payroll.SalaryCertificatesSchema;

export const SelectSalaryCertificateSummariesSchema = z.strictObject({
  certificate: SelectSalaryCertificatesSchema,
  attributes: SelectSalaryCertificateAttributesSchema.nullable(),
});
