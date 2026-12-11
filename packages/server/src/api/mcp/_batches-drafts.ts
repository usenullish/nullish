import { JobsBatchService } from "@usenullish/nullish-engine/payroll";
import type { DbStoreInitArgs } from "@usenullish/nullish-engine";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { WRITE_TOOL, READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type BatchesDraftsArgs = DbStoreInitArgs & { jobs: TriggerJobs };

export class McpToolsBatchesDrafts extends McpTools<BatchesDraftsArgs> {
  private constructor(args: McpToolsInitArgs<BatchesDraftsArgs>) {
    super(args);
  }

  static create(args: McpToolsInitArgs<BatchesDraftsArgs>): McpToolsBatchesDrafts {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerGetGeneratePayslipsJob();
  }

  override registerWriteTools() {
    this.#registerGeneratePayslips();
  }

  #registerGeneratePayslips() {
    this.registerTool({
      title: "generate_payslips",
      annotations: WRITE_TOOL,
      description:
        "Queues the generation of the draft payslips of an open payroll batch: one per employment active in its month that has none yet, so calling it again only adds the missing ones. An exchange rate to the base currency is required for every other currency the wages of the month are paid in (e.g. 1 EUR = 0.93 CHF is 0.93). Returns a job whose state can be followed with get_generate_payslips_job.",
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
        values: ApiSchema.BatchesDrafts.DraftPayslipsRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchesDrafts.DraftPayslipsResponseSchema),
      fn: async ({ batchId, values }) => {
        const result = await JobsBatchService.create({ ...this._args, batchId }).draft(values);

        return this.mapResult(result, (job) => ({ status: "queued" as const, ...job }));
      },
    });
  }

  #registerGetGeneratePayslipsJob() {
    this.registerTool({
      title: "get_generate_payslips_job",
      annotations: READ_ONLY_TOOL,
      description: "Returns the state of a job generating the draft payslips of a payroll batch.",
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
        jobId: CommonSchema.Params.RouteIdParamsSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchesDrafts.DraftPayslipsJobStateResponseSchema),
      fn: async ({ batchId, jobId }) => {
        return await JobsBatchService.create({ ...this._args, batchId }).jobState({ jobId });
      },
    });
  }
}
