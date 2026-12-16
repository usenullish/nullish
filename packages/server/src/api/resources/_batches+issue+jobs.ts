import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { JobsBatchIssueService } from "@usenullish/nullish-engine/payroll";
import { defineGetByIdRoute } from "./_factories/crud-route-config";
import { defineJobStateHandler } from "../handlers/jobs/state";

const route = {
  path: "/payroll/batches/{parentId}/issue/jobs",
  spec: { tag: "Payroll" },
} as const;

const getByIdRoute = defineGetByIdRoute({
  ...route,
  request: {
    params: {
      schema: CommonSchema.Params.ChildRouteIdParamsSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.BatchesIssue.IssuePayslipsJobStateResponseSchema,
    },
    description: "Issuing of the payslips of the batch job status",
  },
});

type GetByIdRoute = typeof getByIdRoute;

@ResourceProvider
export class BatchesIssueJobsHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [route.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): BatchesIssueJobsHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getByIdRoute, handler: this.#getJobStatus });
  }

  readonly #getJobStatus = defineJobStateHandler<GetByIdRoute>({
    jobState: ({ db, userId, jobs, parentId, jobId }) =>
      JobsBatchIssueService.create({ db, jobs, userId, batchId: parentId }).jobState({ jobId }),
    resourceKey: "batch issue job",
  });
}
