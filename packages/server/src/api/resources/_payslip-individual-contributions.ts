import { DbPayslipIndividualContributions } from "@usenullish/nullish-engine/payroll";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import { defineGetByIdHandler } from "../handlers/root/get-by-id";
import { defineDeleteHandler } from "../handlers/root/delete";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineDeleteRoute, defineGetByIdRoute } from "./_factories/crud-route-config";

type SelectPayslipIndividualContributions =
  Records["Payroll"]["PayslipIndividualContributions"]["Select"];

const rootRoute = {
  spec: { tag: "Payroll" },
  path: "/payroll/payslip-individual-contributions",
} as const;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: {
      schema:
        ApiSchema.PayslipIndividualContributions.GetPayslipIndividualContributionResponseSchema,
    },
    description: "Get an individual contribution of a payslip",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete an individual contribution of a draft payslip",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class PayslipIndividualContributionsHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): PayslipIndividualContributionsHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getByIdRoute, handler: this.#getById });
    this.registerRoute({ route: deleteRoute, handler: this.#delete });
  }

  readonly #encode = (contribution: SelectPayslipIndividualContributions) =>
    encodeWithCodecs({
      schema: ApiSchema.PayslipIndividualContributions.PayslipIndividualContributionResponseSchema,
      value: contribution,
    });

  readonly #getById = defineGetByIdHandler<GetByIdRoute, SelectPayslipIndividualContributions>({
    store: (args) => DbPayslipIndividualContributions.create(args),
    resourceKey: "contribution",
    build: ({ result: contribution }) => ({
      contribution: nonNullish(contribution) ? this.#encode(contribution) : contribution,
    }),
  });

  readonly #delete = defineDeleteHandler<
    DeleteRoute,
    SelectPayslipIndividualContributions,
    SelectPayslipIndividualContributions["id"]
  >({
    store: (args) => DbPayslipIndividualContributions.create(args),
    resourceKey: "contribution",
    pKeySchema:
      ApiSchema.PayslipIndividualContributions.GetPayslipIndividualContributionsRequestSchema.shape
        .id,
  });
}
