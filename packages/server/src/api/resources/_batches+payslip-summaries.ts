import { DbCollectionPayslipSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { encodeWithCodecs, isInvalidUuid } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";

type SelectPayslipSummaries = Composites["PayslipSummaries"]["Select"];

const listRoute = defineListRoute({
  spec: { tag: "Payroll" },
  path: "/payroll/batches/{parentId}/payslip-summaries",
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.PayslipSummaries.GetPayslipSummariesResponseSchema },
    description: "Retrieve the payslips of the batch with their employee",
  },
});

type ListRoute = typeof listRoute;

@ResourceProvider
export class PayslipSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): PayslipSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = _defineListHandler<ListRoute, SelectPayslipSummaries>({
    query: async ({ db, userId, context, pagination, sort }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionPayslipSummaries.create({
        db,
        userId,
        foreignKeyId: parentId,
      }).list({ pagination, sort });
    },
    resourceKey: "payslipSummaries",
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.PayslipSummaries.GetPayslipSummariesResponseSchema,
        value: result,
      }),
  });
}
