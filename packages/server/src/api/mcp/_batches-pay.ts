import { JobsBatchPayService } from "@usenullish/nullish-engine/payroll";
import type { DbStoreInitArgs } from "@usenullish/nullish-engine";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { PAY_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { DESTRUCTIVE_TOOL, READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type BatchesPayArgs = DbStoreInitArgs & { jobs: TriggerJobs };

export class McpToolsBatchesPay extends McpTools<BatchesPayArgs> {
  private constructor(args: McpToolsInitArgs<BatchesPayArgs>) {
    super(args);
  }

  static create(args: McpToolsInitArgs<BatchesPayArgs>): McpToolsBatchesPay {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerGetPayPayslipsJob();
  }

  override registerWriteTools() {
    this.#registerPayPayslips();
  }

  #registerPayPayslips() {
    this.registerTool({
      title: "pay_payslips",
      annotations: DESTRUCTIVE_TOOL,
      description: `Queues the payment of up to ${PAY_PAYSLIPS_MAX} issued payslips of an issued payroll batch, each for its full amount to pay, and books one journal entry per payslip. The payslips must share the currency of the payment. All of them are paid or none. Pass the bankRelationId of the bank account the salaries were paid from to book them on its ledger account; without it, the payments are booked on the bank_account system account. Returns a job whose state can be followed with get_pay_payslips_job.`,
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
        values: ApiSchema.BatchesPay.PayPayslipsRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchesPay.PayPayslipsResponseSchema),
      fn: async ({ batchId, values }) => {
        const result = await JobsBatchPayService.create({ ...this._args, batchId }).pay(values);

        return this.mapResult(result, (job) => ({ status: "queued" as const, ...job }));
      },
    });
  }

  #registerGetPayPayslipsJob() {
    this.registerTool({
      title: "get_pay_payslips_job",
      annotations: READ_ONLY_TOOL,
      description: "Returns the state of a job paying payslips of a payroll batch.",
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
        jobId: CommonSchema.Params.RouteIdParamsSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchesPay.PayPayslipsJobStateResponseSchema),
      fn: async ({ batchId, jobId }) => {
        return await JobsBatchPayService.create({ ...this._args, batchId }).jobState({ jobId });
      },
    });
  }
}
