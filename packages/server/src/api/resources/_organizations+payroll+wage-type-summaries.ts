import { DbCollectionWageTypeSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { encodeWithCodecs, isInvalidUuid } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";

type SelectWageTypeSummaries = Composites["WageTypeSummaries"]["Select"];
type FilterWageTypeSummaries = Composites["WageTypeSummaries"]["Filter"];

const listRoute = defineListRoute({
  spec: { tag: "Payroll" },
  path: "/organizations/{parentId}/payroll/wage-type-summaries",
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: {
        schema: ApiSchema.WageTypeSummaries.GetWageTypeSummariesFiltersQuerySchema,
      },
    },
  },
  response: {
    body: { schema: ApiSchema.WageTypeSummaries.GetWageTypeSummariesResponseSchema },
    description:
      "Retrieve the wage types of the organization with the contributions they are subject to and their system purpose",
  },
});

type ListRoute = typeof listRoute;

@ResourceProvider
export class WageTypeSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): WageTypeSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = _defineListHandler<ListRoute, SelectWageTypeSummaries, FilterWageTypeSummaries>({
    query: async ({ db, userId, context, pagination, sort, filters, count }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionWageTypeSummaries.create({
        db,
        userId,
        foreignKeyId: parentId,
      }).list({ pagination, sort, filters, count });
    },
    resourceKey: "wageTypeSummaries",
    filtersSchema: ApiSchema.WageTypeSummaries.GetWageTypeSummariesFiltersQuerySchema,
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.WageTypeSummaries.GetWageTypeSummariesResponseSchema,
        value: result,
      }),
  });
}
