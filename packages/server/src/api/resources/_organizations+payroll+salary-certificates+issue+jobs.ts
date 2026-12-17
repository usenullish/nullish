import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { JobsSalaryCertificatesIssueService } from "@usenullish/nullish-engine/payroll";
import { defineGetByIdRoute } from "./_factories/crud-route-config";
import { defineJobStateHandler } from "../handlers/jobs/state";

const route = {
  path: "/organizations/{parentId}/payroll/salary-certificates/issue/jobs",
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
      schema: ApiSchema.SalaryCertificatesIssueJobs.IssueSalaryCertificatesJobStateResponseSchema,
    },
    description: "Issue of the salary certificates job status",
  },
});

type GetByIdRoute = typeof getByIdRoute;

@ResourceProvider
export class SalaryCertificatesIssueJobsStateHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [route.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): SalaryCertificatesIssueJobsStateHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getByIdRoute, handler: this.#getJobStatus });
  }

  readonly #getJobStatus = defineJobStateHandler<GetByIdRoute>({
    jobState: ({ db, userId, jobs, parentId, jobId }) =>
      JobsSalaryCertificatesIssueService.create({
        db,
        jobs,
        userId,
        organizationId: parentId,
      }).jobState({ jobId }),
    resourceKey: "salary certificates issue job",
  });
}
