import { DbPayslipStatutoryContributions } from "@usenullish/nullish-engine/payroll";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import { defineGetByIdHandler } from "../handlers/root/get-by-id";
import { defineUpdateHandler } from "../handlers/root/update";
import { defineDeleteHandler } from "../handlers/root/delete";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import {
  defineDeleteRoute,
  defineGetByIdRoute,
  definePatchRoute,
} from "./_factories/crud-route-config";

type SelectPayslipStatutoryContributions =
  Records["Payroll"]["PayslipStatutoryContributions"]["Select"];

const rootRoute = {
  spec: { tag: "Payroll" },
  path: "/payroll/payslip-statutory-contributions",
} as const;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: {
      schema: ApiSchema.PayslipStatutoryContributions.GetPayslipStatutoryContributionResponseSchema,
    },
    description: "Get a statutory contribution of a payslip",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: {
      schema:
        ApiSchema.PayslipStatutoryContributions.UpdatePayslipStatutoryContributionRequestSchema,
    },
  },
  response: {
    body: {
      schema:
        ApiSchema.PayslipStatutoryContributions.UpdatePayslipStatutoryContributionResponseSchema,
    },
    description: "Update the base of a statutory contribution of a draft payslip",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a statutory contribution of a draft payslip",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class PayslipStatutoryContributionsHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): PayslipStatutoryContributionsHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getByIdRoute, handler: this.#getById });
    this.registerRoute({ route: updateRoute, handler: this.#update });
    this.registerRoute({ route: deleteRoute, handler: this.#delete });
  }

  readonly #encode = (contribution: SelectPayslipStatutoryContributions) =>
    encodeWithCodecs({
      schema: ApiSchema.PayslipStatutoryContributions.PayslipStatutoryContributionResponseSchema,
      value: contribution,
    });

  readonly #getById = defineGetByIdHandler<GetByIdRoute, SelectPayslipStatutoryContributions>({
    store: (args) => DbPayslipStatutoryContributions.create(args),
    resourceKey: "contribution",
    build: ({ result: contribution }) => ({
      contribution: nonNullish(contribution) ? this.#encode(contribution) : contribution,
    }),
  });

  readonly #update = defineUpdateHandler<
    UpdateRoute,
    SelectPayslipStatutoryContributions,
    SelectPayslipStatutoryContributions["id"]
  >({
    store: (args) => DbPayslipStatutoryContributions.create(args),
    resourceKey: "contribution",
    build: ({ result: contribution }) => ({
      contribution: this.#encode(contribution),
    }),
    pKeySchema:
      ApiSchema.PayslipStatutoryContributions.GetPayslipStatutoryContributionsRequestSchema.shape
        .id,
  });

  readonly #delete = defineDeleteHandler<
    DeleteRoute,
    SelectPayslipStatutoryContributions,
    SelectPayslipStatutoryContributions["id"]
  >({
    store: (args) => DbPayslipStatutoryContributions.create(args),
    resourceKey: "contribution",
    pKeySchema:
      ApiSchema.PayslipStatutoryContributions.GetPayslipStatutoryContributionsRequestSchema.shape
        .id,
  });
}
