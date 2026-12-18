import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { JobsSalaryCertificatesPdfService } from "@usenullish/nullish-engine/payroll";
import { defineGetByIdRoute } from "./_factories/crud-route-config";
import { defineJobStateHandler } from "../handlers/jobs/state";

const route = {
  path: "/organizations/{parentId}/payroll/salary-certificates/pdf/jobs",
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
      schema: ApiSchema.SalaryCertificatesPdf.PdfSalaryCertificatesJobStateResponseSchema,
    },
    description: "PDF generation of the salary certificates job status",
  },
});

type GetByIdRoute = typeof getByIdRoute;

@ResourceProvider
export class SalaryCertificatesPdfJobsHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [route.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): SalaryCertificatesPdfJobsHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getByIdRoute, handler: this.#getJobStatus });
  }

  readonly #getJobStatus = defineJobStateHandler<GetByIdRoute>({
    jobState: ({ db, userId, jobs, parentId, jobId }) =>
      JobsSalaryCertificatesPdfService.create({
        db,
        jobs,
        userId,
        organizationId: parentId,
      }).jobState({ jobId }),
    resourceKey: "salary certificates PDF job",
  });
}
