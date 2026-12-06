import { DbCollectionLineSummaries } from "@usenullish/nullish-engine/billing";
import {
  ApiSchema,
  CommonSchema,
  encodeLineSummaryResponse,
} from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { isInvalidUuid } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";

type SelectLineSummaries = Composites["LineSummaries"]["Select"];
type FilterLineSummaries = Composites["LineSummaries"]["Filter"];

const listRoute = defineListRoute({
  spec: { tag: "Invoice line summaries" },
  path: "/billing/invoices/{parentId}/line-summaries",
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: {
        schema: ApiSchema.LineSummaries.GetLineSummariesFiltersQuerySchema,
      },
    },
  },
  response: {
    body: { schema: ApiSchema.LineSummaries.GetLineSummariesResponseSchema },
    description: "Retrieve the lines of an invoice, each with its amount",
  },
});

type ListRoute = typeof listRoute;

@ResourceProvider
export class LineSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): LineSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = _defineListHandler<ListRoute, SelectLineSummaries, FilterLineSummaries>({
    query: async ({ db, userId, context, pagination, sort, filters }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionLineSummaries.create({
        db,
        userId,
        foreignKeyId: parentId,
      }).list({ pagination, sort, filters });
    },
    resourceKey: "lineSummaries",
    filtersSchema: ApiSchema.LineSummaries.GetLineSummariesFiltersQuerySchema,
    build: ({ result: { data: lineSummaries, pagination } }) => ({
      data: lineSummaries.map(encodeLineSummaryResponse),
      pagination,
    }),
  });
}
