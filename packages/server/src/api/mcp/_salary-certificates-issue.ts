import { JobsSalaryCertificatesIssueService } from "@usenullish/nullish-engine/payroll";
import type { DbStoreInitArgs } from "@usenullish/nullish-engine";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { ISSUE_SALARY_CERTIFICATES_MAX } from "@usenullish/nullish-schema/services";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { DESTRUCTIVE_TOOL, READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type SalaryCertificatesIssueArgs = DbStoreInitArgs & { jobs: TriggerJobs };

export class McpToolsSalaryCertificatesIssue extends McpTools<SalaryCertificatesIssueArgs> {
  private constructor(args: McpToolsInitArgs<SalaryCertificatesIssueArgs>) {
    super(args);
  }

  static create(
    args: McpToolsInitArgs<SalaryCertificatesIssueArgs>,
  ): McpToolsSalaryCertificatesIssue {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerGetIssueSalaryCertificatesJob();
  }

  override registerWriteTools() {
    this.#registerIssueSalaryCertificates();
  }

  #registerIssueSalaryCertificates() {
    this.registerTool({
      title: "issue_salary_certificates",
      annotations: DESTRUCTIVE_TOOL,
      description: `Queues the issue of the draft salary certificates of a year of up to ${ISSUE_SALARY_CERTIFICATES_MAX} employees of an organization. All of them are issued or none. Returns a job whose state can be followed with get_issue_salary_certificates_job.`,
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        values: ApiSchema.SalaryCertificatesIssueJobs.IssueSalaryCertificatesRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.SalaryCertificatesIssueJobs.IssueSalaryCertificatesResponseSchema,
      ),
      fn: async ({ organizationId, values }) => {
        const result = await JobsSalaryCertificatesIssueService.create({
          ...this._args,
          organizationId,
        }).issue(values);

        return this.mapResult(result, (job) => ({ status: "queued" as const, ...job }));
      },
    });
  }

  #registerGetIssueSalaryCertificatesJob() {
    this.registerTool({
      title: "get_issue_salary_certificates_job",
      annotations: READ_ONLY_TOOL,
      description: "Returns the state of a job issuing salary certificates of an organization.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        jobId: CommonSchema.Params.RouteIdParamsSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.SalaryCertificatesIssueJobs.IssueSalaryCertificatesJobStateResponseSchema,
      ),
      fn: async ({ organizationId, jobId }) => {
        return await JobsSalaryCertificatesIssueService.create({
          ...this._args,
          organizationId,
        }).jobState({ jobId });
      },
    });
  }
}
