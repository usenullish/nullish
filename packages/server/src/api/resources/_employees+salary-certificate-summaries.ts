import { DbCollectionSalaryCertificateSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { encodeWithCodecs, isInvalidUuid } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";

type SelectSalaryCertificateSummaries = Composites["SalaryCertificateSummaries"]["Select"];

const listRoute = defineListRoute({
  spec: { tag: "Payroll" },
  path: "/payroll/employees/{parentId}/salary-certificate-summaries",
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.SalaryCertificateSummaries.GetSalaryCertificateSummariesResponseSchema,
    },
    description: "Retrieve the salary certificates of an employee with their attributes",
  },
});

type ListRoute = typeof listRoute;

@ResourceProvider
export class SalaryCertificateSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): SalaryCertificateSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = _defineListHandler<ListRoute, SelectSalaryCertificateSummaries>({
    query: async ({ db, userId, context, pagination, sort }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionSalaryCertificateSummaries.create({
        db,
        userId,
        foreignKeyId: parentId,
      }).list({ pagination, sort });
    },
    resourceKey: "salaryCertificateSummaries",
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.SalaryCertificateSummaries.GetSalaryCertificateSummariesResponseSchema,
        value: result,
      }),
  });
}
