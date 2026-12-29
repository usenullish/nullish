import { DbCollectionContributionRateSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { encodeWithCodecs, isInvalidUuid } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";

type SelectContributionRateSummaries = Composites["ContributionRateSummaries"]["Select"];
type FilterContributionRateSummaries = Composites["ContributionRateSummaries"]["Filter"];

const listRoute = defineListRoute({
  spec: { tag: "Payroll" },
  path: "/organizations/{parentId}/payroll/contribution-rate-summaries",
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: {
        schema: ApiSchema.ContributionRateSummaries.GetContributionRateSummariesFiltersQuerySchema,
      },
    },
  },
  response: {
    body: {
      schema: ApiSchema.ContributionRateSummaries.GetContributionRateSummariesResponseSchema,
    },
    description:
      "Retrieve the payroll contribution rates: the ones set by law and the ones of the organization's contracts with its fund and insurers",
  },
});

type ListRoute = typeof listRoute;

@ResourceProvider
export class ContributionRateSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): ContributionRateSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = _defineListHandler<
    ListRoute,
    SelectContributionRateSummaries,
    FilterContributionRateSummaries
  >({
    query: async ({ db, userId, context, pagination, sort, filters, count }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionContributionRateSummaries.create({
        db,
        userId,
        foreignKeyId: parentId,
      }).list({ pagination, sort, filters, count });
    },
    resourceKey: "contribution-rate-summaries",
    filtersSchema:
      ApiSchema.ContributionRateSummaries.GetContributionRateSummariesFiltersQuerySchema,
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.ContributionRateSummaries.GetContributionRateSummariesResponseSchema,
        value: result,
      }),
  });
}
