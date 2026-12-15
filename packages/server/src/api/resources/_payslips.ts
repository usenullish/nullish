import { DbPayslips } from "@usenullish/nullish-engine/payroll";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { defineDeleteHandler } from "../handlers/root/delete";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineDeleteRoute } from "./_factories/crud-route-config";

type SelectPayslips = Records["Payroll"]["Payslips"]["Select"];

const rootRoute = {
  spec: { tag: "Payroll" },
  path: "/payroll/payslips",
} as const;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a draft payslip",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class PayslipsHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): PayslipsHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: deleteRoute, handler: this.#delete });
  }

  readonly #delete = defineDeleteHandler<DeleteRoute, SelectPayslips, SelectPayslips["id"]>({
    store: (args) => DbPayslips.create(args),
    resourceKey: "payslip",
    pKeySchema: ApiSchema.PayslipSummaries.PayslipResponseSchema.shape.id,
  });
}
