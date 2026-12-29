import { DbCollectionEmployeeSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { encodeWithCodecs, isInvalidUuid } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";

type SelectEmployeeSummaries = Composites["EmployeeSummaries"]["Select"];
type FilterEmployeeSummaries = Composites["EmployeeSummaries"]["Filter"];

const listRoute = defineListRoute({
  spec: { tag: "Payroll" },
  path: "/organizations/{parentId}/payroll/employee-summaries",
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: {
        schema: ApiSchema.EmployeeSummaries.GetEmployeeSummariesFiltersQuerySchema,
      },
    },
  },
  response: {
    body: { schema: ApiSchema.EmployeeSummaries.GetEmployeeSummariesResponseSchema },
    description: "Retrieve the employees of the organization with their employments",
  },
});

type ListRoute = typeof listRoute;

@ResourceProvider
export class EmployeeSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): EmployeeSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = _defineListHandler<ListRoute, SelectEmployeeSummaries, FilterEmployeeSummaries>({
    query: async ({ db, userId, context, pagination, sort, filters, count }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionEmployeeSummaries.create({
        db,
        userId,
        foreignKeyId: parentId,
      }).list({ pagination, sort, filters, count });
    },
    resourceKey: "employeeSummaries",
    filtersSchema: ApiSchema.EmployeeSummaries.GetEmployeeSummariesFiltersQuerySchema,
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.EmployeeSummaries.GetEmployeeSummariesResponseSchema,
        value: result,
      }),
  });
}
