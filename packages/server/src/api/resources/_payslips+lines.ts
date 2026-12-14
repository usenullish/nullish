import { encodeWithCodecs } from "@usenullish/nullish-common";
import { DbCollectionPayslipLines } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { defineChildListHandler } from "../handlers/child/list";

type SelectPayslipLines = Records["Payroll"]["PayslipLines"]["Select"];

const route = {
  spec: { tag: "Payroll" },
  path: "/payroll/payslips/{parentId}/lines",
} as const;

const listRoute = defineListRoute({
  ...route,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.PayslipLines.GetPayslipLinesResponseSchema },
    description: "Retrieve the lines of a payslip",
  },
});

type ListRoute = typeof listRoute;

@ResourceProvider
export class PayslipLinesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [route.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): PayslipLinesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = defineChildListHandler<ListRoute, SelectPayslipLines>({
    store: (args) => DbCollectionPayslipLines.create(args),
    resourceKey: "payslipLines",
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.PayslipLines.GetPayslipLinesResponseSchema,
        value: result,
      }),
  });
}
