import { DbBatchSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineGetByIdRoute } from "./_factories/crud-route-config";
import { _defineGetByIdHandler } from "../handlers/_get-by-id";

type SelectBatchSummaries = Composites["BatchSummaries"]["Select"];

const getByIdRoute = defineGetByIdRoute({
  spec: { tag: "Payroll" },
  path: "/payroll/batch-summaries",
  response: {
    body: { schema: ApiSchema.BatchSummaries.GetBatchSummaryResponseSchema },
    description: "Get a payroll batch with the totals of its payslips",
  },
});

type GetByIdRoute = typeof getByIdRoute;

@ResourceProvider
export class BatchSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [getByIdRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): BatchSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getByIdRoute, handler: this.#getById });
  }

  readonly #getById = _defineGetByIdHandler<GetByIdRoute, SelectBatchSummaries>({
    query: async ({ db, userId, id }) =>
      await DbBatchSummaries.create({ db, userId }).find({ pKey: id }),
    resourceKey: "batchSummary",
    build: ({ result: batchSummary }) => ({
      batchSummary: nonNullish(batchSummary)
        ? encodeWithCodecs({
            schema: ApiSchema.BatchSummaries.BatchSummarySchema,
            value: batchSummary,
          })
        : batchSummary,
    }),
  });
}
