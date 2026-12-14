import { encodeWithCodecs, isInvalidUuid } from "@usenullish/nullish-common";
import { DbCollectionPayslipLineContributionSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";

type SelectPayslipLineContributionSummaries =
  Composites["PayslipLineContributionSummaries"]["Select"];
type FilterPayslipLineContributionSummaries =
  Composites["PayslipLineContributionSummaries"]["Filter"];

const listRoute = defineListRoute({
  spec: { tag: "Payroll" },
  path: "/payroll/payslips/{parentId}/line-contribution-summaries",
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: {
        schema:
          ApiSchema.PayslipLineContributionSummaries
            .GetPayslipLineContributionSummariesFiltersQuerySchema,
      },
    },
  },
  response: {
    body: {
      schema:
        ApiSchema.PayslipLineContributionSummaries
          .GetPayslipLineContributionSummariesResponseSchema,
    },
    description:
      "Retrieve the lines and the contributions of a payslip, each contribution with its employee and employer shares",
  },
});

type ListRoute = typeof listRoute;

@ResourceProvider
export class PayslipLineContributionSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): PayslipLineContributionSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = _defineListHandler<
    ListRoute,
    SelectPayslipLineContributionSummaries,
    FilterPayslipLineContributionSummaries
  >({
    query: async ({ db, userId, context, pagination, sort, filters, count }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionPayslipLineContributionSummaries.create({
        db,
        userId,
        foreignKeyId: parentId,
      }).list({ pagination, sort, filters, count });
    },
    resourceKey: "payslipLineContributionSummaries",
    filtersSchema:
      ApiSchema.PayslipLineContributionSummaries
        .GetPayslipLineContributionSummariesFiltersQuerySchema,
    build: ({ result }) =>
      encodeWithCodecs({
        schema:
          ApiSchema.PayslipLineContributionSummaries
            .GetPayslipLineContributionSummariesResponseSchema,
        value: result,
      }),
  });
}
