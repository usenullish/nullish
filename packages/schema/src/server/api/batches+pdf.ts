import * as z from "zod";
import { JobsSchema } from "../../jobs";
import { ServicesSchema } from "../../services";
import { ChildRouteIdParamsSchema } from "../common/params";

export const GeneratePdfPayslipsRequestSchema =
  ServicesSchema.PayrollSchema.GeneratePdfPayslipsArgsSchema;

export const PdfPayslipsJobStateResponseSchema =
  JobsSchema.PdfPayslipsSchema.PdfPayslipsJobStateSchema;

export const PdfPayslipsResponseSchema = z.strictObject({
  status: z.literal("queued"),
  ...JobsSchema.CommonSchema.ScheduledJobSchema.shape,
});

export const DownloadPdfPayslipsParamsSchema = z.strictObject({
  ...ChildRouteIdParamsSchema.shape,
  output: ServicesSchema.PayrollSchema.PdfPayslipsStreamArgsSchema.shape.output,
});
