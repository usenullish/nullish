import { DbCollectionInsuranceSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { encodeWithCodecs, isInvalidUuid } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";

type SelectInsuranceSummaries = Composites["InsuranceSummaries"]["Select"];
type FilterInsuranceSummaries = Composites["InsuranceSummaries"]["Filter"];

const listRoute = defineListRoute({
  spec: { tag: "Payroll" },
  path: "/organizations/{parentId}/payroll/insurance-summaries",
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: {
        schema: ApiSchema.InsuranceSummaries.GetInsuranceSummariesFiltersQuerySchema,
      },
    },
  },
  response: {
    body: { schema: ApiSchema.InsuranceSummaries.GetInsuranceSummariesResponseSchema },
    description: "Retrieve the employments of the organization with their insurances",
  },
});

type ListRoute = typeof listRoute;

@ResourceProvider
export class InsuranceSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): InsuranceSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = _defineListHandler<
    ListRoute,
    SelectInsuranceSummaries,
    FilterInsuranceSummaries
  >({
    query: async ({ db, userId, context, pagination, sort, filters }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionInsuranceSummaries.create({
        db,
        userId,
        foreignKeyId: parentId,
      }).list({ pagination, sort, filters });
    },
    resourceKey: "insuranceSummaries",
    filtersSchema: ApiSchema.InsuranceSummaries.GetInsuranceSummariesFiltersQuerySchema,
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.InsuranceSummaries.GetInsuranceSummariesResponseSchema,
        value: result,
      }),
  });
}
