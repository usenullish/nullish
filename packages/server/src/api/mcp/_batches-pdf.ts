import { JobsBatchPdfService } from "@usenullish/nullish-engine/payroll";
import type { DbStoreInitArgs } from "@usenullish/nullish-engine";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { PDF_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { WRITE_TOOL, READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type BatchesPdfArgs = DbStoreInitArgs & { jobs: TriggerJobs };

export class McpToolsBatchesPdf extends McpTools<BatchesPdfArgs> {
  private constructor(args: McpToolsInitArgs<BatchesPdfArgs>) {
    super(args);
  }

  static create(args: McpToolsInitArgs<BatchesPdfArgs>): McpToolsBatchesPdf {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerGetPayslipsPdfJob();
  }

  override registerWriteTools() {
    this.#registerGeneratePayslipsPdf();
  }

  #registerGeneratePayslipsPdf() {
    this.registerTool({
      title: "generate_payslips_pdf",
      annotations: WRITE_TOOL,
      description: `Queues the PDF of up to ${PDF_PAYSLIPS_MAX} payslips of a payroll batch, with a template of the organization or the default one in a language. Returns a job whose state can be followed with get_payslips_pdf_job.`,
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
        values: ApiSchema.BatchesPdf.GeneratePdfPayslipsRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchesPdf.PdfPayslipsResponseSchema),
      fn: async ({ batchId, values }) => {
        const result = await JobsBatchPdfService.create({ ...this._args, batchId }).generatePdf(
          values,
        );

        return this.mapResult(result, (job) => ({ status: "queued" as const, ...job }));
      },
    });
  }

  #registerGetPayslipsPdfJob() {
    this.registerTool({
      title: "get_payslips_pdf_job",
      annotations: READ_ONLY_TOOL,
      description: "Returns the state of a job printing payslips of a payroll batch.",
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
        jobId: CommonSchema.Params.RouteIdParamsSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchesPdf.PdfPayslipsJobStateResponseSchema),
      fn: async ({ batchId, jobId }) => {
        return await JobsBatchPdfService.create({ ...this._args, batchId }).jobState({ jobId });
      },
    });
  }
}
