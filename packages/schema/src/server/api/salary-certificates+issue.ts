import * as z from "zod";
import { RecordsSchema } from "../../records";
import { SalaryCertificateResponseSchema } from "./salary-certificate-summaries";

export const IssueSalaryCertificateRequestSchema =
  RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema.pick({
    version: true,
  });

export const IssueSalaryCertificateResponseSchema = z.strictObject({
  certificate: SalaryCertificateResponseSchema,
});
