import {
  DbCollectionOrganizationContributionRates,
  DbOrganizationContributionRates,
} from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import { CrudResource } from "./_factories/crud-resource";
import { type ResourceArgs, ResourceProvider } from "./_factories/resource";
import {
  defineDeleteRoute,
  defineGetByIdRoute,
  defineListRoute,
  definePatchRoute,
  definePostRoute,
} from "./_factories/crud-route-config";
import { defineChildListHandler } from "../handlers/child/list";
import { defineGetByIdHandler } from "../handlers/root/get-by-id";
import { defineChildCreateHandler } from "../handlers/child/create";
import { defineUpdateHandler } from "../handlers/root/update";
import { defineDeleteHandler } from "../handlers/root/delete";

type SelectOrganizationContributionRates =
  Records["Payroll"]["OrganizationContributionRates"]["Select"];

const route = {
  spec: { tag: "Payroll" },
} as const;

const childRoute = {
  ...route,
  path: "/organizations/{parentId}/payroll/contribution-rates",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/contribution-rates",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: {
      schema:
        ApiSchema.OrganizationContributionRates.GetOrganizationContributionRatesResponseSchema,
    },
    description: "Retrieve the contribution rates of the organization's contracts",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: {
      schema: ApiSchema.OrganizationContributionRates.GetOrganizationContributionRateResponseSchema,
    },
    description: "Get a contribution rate of the organization's contracts",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: {
      schema:
        ApiSchema.OrganizationContributionRates.CreateOrganizationContributionRateRequestSchema,
    },
  },
  response: {
    body: {
      schema:
        ApiSchema.OrganizationContributionRates.CreateOrganizationContributionRateResponseSchema,
    },
    description: "Create a contribution rate of the organization's contracts",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: {
      schema:
        ApiSchema.OrganizationContributionRates.UpdateOrganizationContributionRateRequestSchema,
    },
  },
  response: {
    body: {
      schema:
        ApiSchema.OrganizationContributionRates.UpdateOrganizationContributionRateResponseSchema,
    },
    description: "Update a contribution rate of the organization's contracts",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a contribution rate of the organization's contracts",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class OrganizationContributionRatesHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): OrganizationContributionRatesHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<ListRoute, SelectOrganizationContributionRates>({
      store: (args) => DbCollectionOrganizationContributionRates.create(args),
      resourceKey: "contribution+rates",
      build: ({ result: { data: rates, pagination } }) => ({
        data: rates.map(this.#encodeResponse),
        pagination,
      }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, SelectOrganizationContributionRates>({
      store: (args) => DbOrganizationContributionRates.create(args),
      resourceKey: "contribution+rate",
      build: ({ result: rate }) => ({
        rate: nonNullish(rate) ? this.#encodeResponse(rate) : rate,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, SelectOrganizationContributionRates>({
      store: (args) => DbCollectionOrganizationContributionRates.create(args),
      resourceKey: "contribution+rate",
      build: ({ result: rate }) => ({
        rate: this.#encodeResponse(rate),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<
      UpdateRoute,
      SelectOrganizationContributionRates,
      SelectOrganizationContributionRates["id"]
    >({
      store: (args) => DbOrganizationContributionRates.create(args),
      resourceKey: "contribution+rate",
      build: ({ result: rate }) => ({
        rate: this.#encodeResponse(rate),
      }),
      pKeySchema:
        ApiSchema.OrganizationContributionRates.GetOrganizationContributionRatesRequestSchema.shape
          .id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<
      DeleteRoute,
      SelectOrganizationContributionRates,
      SelectOrganizationContributionRates["id"]
    >({
      store: (args) => DbOrganizationContributionRates.create(args),
      resourceKey: "contribution+rate",
      pKeySchema:
        ApiSchema.OrganizationContributionRates.GetOrganizationContributionRatesRequestSchema.shape
          .id,
    }),
  };

  #encodeResponse = (rate: SelectOrganizationContributionRates) =>
    encodeWithCodecs({
      schema: ApiSchema.OrganizationContributionRates.OrganizationContributionRatesResponseSchema,
      value: rate,
    });
}
