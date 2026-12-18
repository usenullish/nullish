import * as z from "zod";
import { JobsSchema } from "../../jobs";
import { ServicesSchema } from "../../services";
import { ChildRouteIdParamsSchema } from "../common/params";

export const GeneratePdfSalaryCertificatesRequestSchema =
  ServicesSchema.PayrollSchema.GeneratePdfSalaryCertificatesArgsSchema;

export const PdfSalaryCertificatesJobStateResponseSchema =
  JobsSchema.PdfSalaryCertificatesSchema.PdfSalaryCertificatesJobStateSchema;

export const PdfSalaryCertificatesResponseSchema = z.strictObject({
  status: z.literal("queued"),
  ...JobsSchema.CommonSchema.ScheduledJobSchema.shape,
});

export const DownloadPdfSalaryCertificatesParamsSchema = z.strictObject({
  ...ChildRouteIdParamsSchema.shape,
  output: ServicesSchema.PayrollSchema.PdfSalaryCertificatesStreamArgsSchema.shape.output,
});
