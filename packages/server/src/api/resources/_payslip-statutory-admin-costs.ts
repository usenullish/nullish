import { DbPayslipStatutoryAdminCosts } from "@usenullish/nullish-engine/payroll";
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

type SelectPayslipStatutoryAdminCosts = Records["Payroll"]["PayslipStatutoryAdminCosts"]["Select"];

const rootRoute = {
  spec: { tag: "Payroll" },
  path: "/payroll/payslip-admin-costs",
} as const;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: {
      schema: ApiSchema.PayslipStatutoryAdminCosts.GetPayslipStatutoryAdminCostResponseSchema,
    },
    description: "Get the admin costs of a payslip",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: {
      schema: ApiSchema.PayslipStatutoryAdminCosts.UpdatePayslipStatutoryAdminCostRequestSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.PayslipStatutoryAdminCosts.UpdatePayslipStatutoryAdminCostResponseSchema,
    },
    description: "Update the base of the admin costs of a draft payslip",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete the admin costs of a draft payslip",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class PayslipStatutoryAdminCostsHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): PayslipStatutoryAdminCostsHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getByIdRoute, handler: this.#getById });
    this.registerRoute({ route: updateRoute, handler: this.#update });
    this.registerRoute({ route: deleteRoute, handler: this.#delete });
  }

  readonly #encode = (contribution: SelectPayslipStatutoryAdminCosts) =>
    encodeWithCodecs({
      schema: ApiSchema.PayslipStatutoryAdminCosts.PayslipStatutoryAdminCostResponseSchema,
      value: contribution,
    });

  readonly #getById = defineGetByIdHandler<GetByIdRoute, SelectPayslipStatutoryAdminCosts>({
    store: (args) => DbPayslipStatutoryAdminCosts.create(args),
    resourceKey: "contribution",
    build: ({ result: contribution }) => ({
      contribution: nonNullish(contribution) ? this.#encode(contribution) : contribution,
    }),
  });

  readonly #update = defineUpdateHandler<
    UpdateRoute,
    SelectPayslipStatutoryAdminCosts,
    SelectPayslipStatutoryAdminCosts["id"]
  >({
    store: (args) => DbPayslipStatutoryAdminCosts.create(args),
    resourceKey: "contribution",
    build: ({ result: contribution }) => ({
      contribution: this.#encode(contribution),
    }),
    pKeySchema:
      ApiSchema.PayslipStatutoryAdminCosts.GetPayslipStatutoryAdminCostsRequestSchema.shape.id,
  });

  readonly #delete = defineDeleteHandler<
    DeleteRoute,
    SelectPayslipStatutoryAdminCosts,
    SelectPayslipStatutoryAdminCosts["id"]
  >({
    store: (args) => DbPayslipStatutoryAdminCosts.create(args),
    resourceKey: "contribution",
    pKeySchema:
      ApiSchema.PayslipStatutoryAdminCosts.GetPayslipStatutoryAdminCostsRequestSchema.shape.id,
  });
}
