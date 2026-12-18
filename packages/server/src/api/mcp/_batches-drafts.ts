import { JobsBatchDraftService } from "@usenullish/nullish-engine/payroll";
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
    this.#registerAddMissingPayslips();
  }

  #registerGeneratePayslips() {
    this.registerTool({
      title: "generate_payslips",
      annotations: WRITE_TOOL,
      description:
        "Queues the generation of the draft payslips of an open payroll batch: one per employment active in its month that has none yet, so calling it again only adds the missing ones. Returns status queued with a job whose state can be followed with get_generate_payslips_job, or status rejected with the currencies of the month's wages and of the statutory contribution rates that need an exchange rate to the base currency (e.g. 1 EUR = 0.93 CHF is 0.93): call again with those rates in values.exchangeRates.",
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
        values: ApiSchema.BatchesDrafts.DraftPayslipsRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchesDrafts.DraftPayslipsResponseSchema),
      fn: async ({ batchId, values }) => {
        return await JobsBatchDraftService.create({ ...this._args, batchId }).draft(values);
      },
    });
  }

  #registerAddMissingPayslips() {
    this.registerTool({
      title: "add_missing_payslips",
      annotations: WRITE_TOOL,
      description:
        "Queues the generation of the missing draft payslips of an open payroll batch: one per employment active in its month that has none yet. The currencies already in the batch keep their exchange rate; rates are only needed for currencies new to the batch. Returns status queued with a job whose state can be followed with get_generate_payslips_job, or status rejected with the currencies that need an exchange rate to the base currency (e.g. 1 EUR = 0.93 CHF is 0.93): call again with those rates in values.exchangeRates.",
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
        values: ApiSchema.BatchesDrafts.DraftPayslipsRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchesDrafts.DraftPayslipsResponseSchema),
      fn: async ({ batchId, values }) => {
        return await JobsBatchDraftService.create({ ...this._args, batchId }).addMissing(values);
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
        return await JobsBatchDraftService.create({ ...this._args, batchId }).jobState({ jobId });
      },
    });
  }
}
