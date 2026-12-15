import { DbPayslipOrganizationContributions } from "@usenullish/nullish-engine/payroll";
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

type SelectPayslipOrganizationContributions =
  Records["Payroll"]["PayslipOrganizationContributions"]["Select"];

const rootRoute = {
  spec: { tag: "Payroll" },
  path: "/payroll/payslip-organization-contributions",
} as const;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: {
      schema:
        ApiSchema.PayslipOrganizationContributions.GetPayslipOrganizationContributionResponseSchema,
    },
    description: "Get an organization contribution of a payslip",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: {
      schema:
        ApiSchema.PayslipOrganizationContributions
          .UpdatePayslipOrganizationContributionRequestSchema,
    },
  },
  response: {
    body: {
      schema:
        ApiSchema.PayslipOrganizationContributions
          .UpdatePayslipOrganizationContributionResponseSchema,
    },
    description: "Update the base of an organization contribution of a draft payslip",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete an organization contribution of a draft payslip",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class PayslipOrganizationContributionsHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): PayslipOrganizationContributionsHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getByIdRoute, handler: this.#getById });
    this.registerRoute({ route: updateRoute, handler: this.#update });
    this.registerRoute({ route: deleteRoute, handler: this.#delete });
  }

  readonly #encode = (contribution: SelectPayslipOrganizationContributions) =>
    encodeWithCodecs({
      schema:
        ApiSchema.PayslipOrganizationContributions.PayslipOrganizationContributionResponseSchema,
      value: contribution,
    });

  readonly #getById = defineGetByIdHandler<GetByIdRoute, SelectPayslipOrganizationContributions>({
    store: (args) => DbPayslipOrganizationContributions.create(args),
    resourceKey: "contribution",
    build: ({ result: contribution }) => ({
      contribution: nonNullish(contribution) ? this.#encode(contribution) : contribution,
    }),
  });

  readonly #update = defineUpdateHandler<
    UpdateRoute,
    SelectPayslipOrganizationContributions,
    SelectPayslipOrganizationContributions["id"]
  >({
    store: (args) => DbPayslipOrganizationContributions.create(args),
    resourceKey: "contribution",
    build: ({ result: contribution }) => ({
      contribution: this.#encode(contribution),
    }),
    pKeySchema:
      ApiSchema.PayslipOrganizationContributions.GetPayslipOrganizationContributionsRequestSchema
        .shape.id,
  });

  readonly #delete = defineDeleteHandler<
    DeleteRoute,
    SelectPayslipOrganizationContributions,
    SelectPayslipOrganizationContributions["id"]
  >({
    store: (args) => DbPayslipOrganizationContributions.create(args),
    resourceKey: "contribution",
    pKeySchema:
      ApiSchema.PayslipOrganizationContributions.GetPayslipOrganizationContributionsRequestSchema
        .shape.id,
  });
}
