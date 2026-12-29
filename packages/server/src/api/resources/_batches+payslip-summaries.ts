import {
  DbCollectionPayslipSummaries,
  DbPayslipSummaries,
} from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { encodeWithCodecs, isInvalidUuid, nonNullish } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineGetByIdRoute, defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";
import { _defineGetByIdHandler } from "../handlers/_get-by-id";

type SelectPayslipSummaries = Composites["PayslipSummaries"]["Select"];

const route = {
  spec: { tag: "Payroll" },
} as const;

const childRoute = {
  ...route,
  path: "/payroll/batches/{parentId}/payslip-summaries",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/payslip-summaries",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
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

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: { schema: ApiSchema.PayslipSummaries.GetPayslipSummaryResponseSchema },
    description: "Get a payslip with its employee and its amounts",
  },
});

type GetByIdRoute = typeof getByIdRoute;

@ResourceProvider
export class PayslipSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): PayslipSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
    this.registerRoute({ route: getByIdRoute, handler: this.#getById });
  }

  readonly #list = _defineListHandler<ListRoute, SelectPayslipSummaries>({
    query: async ({ db, userId, context, pagination, sort, count }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionPayslipSummaries.create({
        db,
        userId,
        foreignKeyId: parentId,
      }).list({ pagination, sort, count });
    },
    resourceKey: "payslipSummaries",
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.PayslipSummaries.GetPayslipSummariesResponseSchema,
        value: result,
      }),
  });

  readonly #getById = _defineGetByIdHandler<GetByIdRoute, SelectPayslipSummaries>({
    query: async ({ db, userId, id }) =>
      await DbPayslipSummaries.create({ db, userId }).find({ pKey: id }),
    resourceKey: "payslipSummary",
    build: ({ result: payslipSummary }) => ({
      payslipSummary: nonNullish(payslipSummary)
        ? encodeWithCodecs({
            schema: ApiSchema.PayslipSummaries.PayslipSummarySchema,
            value: payslipSummary,
          })
        : payslipSummary,
    }),
  });
}
