import { JobsBatchIssueService } from "@usenullish/nullish-engine/payroll";
import type { DbStoreInitArgs } from "@usenullish/nullish-engine";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { DESTRUCTIVE_TOOL, READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type BatchesIssueArgs = DbStoreInitArgs & { jobs: TriggerJobs };

export class McpToolsBatchesIssue extends McpTools<BatchesIssueArgs> {
  private constructor(args: McpToolsInitArgs<BatchesIssueArgs>) {
    super(args);
  }

  static create(args: McpToolsInitArgs<BatchesIssueArgs>): McpToolsBatchesIssue {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerGetIssuePayslipsJob();
  }

  override registerWriteTools() {
    this.#registerIssuePayslips();
  }

  #registerIssuePayslips() {
    this.registerTool({
      title: "issue_payslips",
      annotations: DESTRUCTIVE_TOOL,
      description:
        "Queues the issuing of the draft payslips of an open payroll batch: books their journal entry, issues them and closes the batch. It cannot be undone, and the batch takes no new payslip afterwards. Returns a job whose state can be followed with get_issue_payslips_job.",
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchesIssue.IssuePayslipsResponseSchema),
      fn: async ({ batchId }) => {
        const result = await JobsBatchIssueService.create({ ...this._args, batchId }).issue();

        return this.mapResult(result, (job) => ({ status: "queued" as const, ...job }));
      },
    });
  }

  #registerGetIssuePayslipsJob() {
    this.registerTool({
      title: "get_issue_payslips_job",
      annotations: READ_ONLY_TOOL,
      description: "Returns the state of a job issuing the draft payslips of a payroll batch.",
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
        jobId: CommonSchema.Params.RouteIdParamsSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchesIssue.IssuePayslipsJobStateResponseSchema),
      fn: async ({ batchId, jobId }) => {
        return await JobsBatchIssueService.create({ ...this._args, batchId }).jobState({ jobId });
      },
    });
  }
}
