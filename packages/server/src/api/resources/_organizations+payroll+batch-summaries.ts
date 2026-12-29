import { DbCollectionBatchSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { encodeWithCodecs, isInvalidUuid } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";

type SelectBatchSummaries = Composites["BatchSummaries"]["Select"];
type FilterBatchSummaries = Composites["BatchSummaries"]["Filter"];

const listRoute = defineListRoute({
  spec: { tag: "Payroll" },
  path: "/organizations/{parentId}/payroll/batch-summaries",
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: {
        schema: ApiSchema.BatchSummaries.GetBatchSummariesFiltersQuerySchema,
      },
    },
  },
  response: {
    body: {
      schema: ApiSchema.BatchSummaries.GetBatchSummariesResponseSchema,
    },
    description:
      "Retrieve the payroll batches of the organization with the totals of their payslips",
  },
});

type ListRoute = typeof listRoute;

@ResourceProvider
export class OrganizationBatchSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): OrganizationBatchSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = _defineListHandler<ListRoute, SelectBatchSummaries, FilterBatchSummaries>({
    query: async ({ db, userId, context, pagination, sort, filters, count }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionBatchSummaries.create({
        db,
        userId,
        foreignKeyId: parentId,
      }).list({ pagination, sort, filters, count });
    },
    resourceKey: "batch-summaries",
    filtersSchema: ApiSchema.BatchSummaries.GetBatchSummariesFiltersQuerySchema,
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.BatchSummaries.GetBatchSummariesResponseSchema,
        value: result,
      }),
  });
}
