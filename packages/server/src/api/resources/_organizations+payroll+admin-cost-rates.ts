import {
  DbCollectionStatutoryAdminCostRates,
  DbStatutoryAdminCostRates,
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

type SelectStatutoryAdminCostRates = Records["Payroll"]["StatutoryAdminCostRates"]["Select"];

const route = {
  spec: { tag: "Payroll" },
} as const;

const childRoute = {
  ...route,
  path: "/organizations/{parentId}/payroll/admin-cost-rates",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/admin-cost-rates",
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
      schema: ApiSchema.StatutoryAdminCostRates.GetStatutoryAdminCostRatesResponseSchema,
    },
    description: "Retrieve the organization's admin cost rates on the statutory contributions",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: {
      schema: ApiSchema.StatutoryAdminCostRates.GetStatutoryAdminCostRateResponseSchema,
    },
    description: "Get an admin cost rate of the organization",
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
      schema: ApiSchema.StatutoryAdminCostRates.CreateStatutoryAdminCostRateRequestSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.StatutoryAdminCostRates.CreateStatutoryAdminCostRateResponseSchema,
    },
    description: "Create an admin cost rate of the organization",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: {
      schema: ApiSchema.StatutoryAdminCostRates.UpdateStatutoryAdminCostRateRequestSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.StatutoryAdminCostRates.UpdateStatutoryAdminCostRateResponseSchema,
    },
    description: "Update an admin cost rate of the organization",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete an admin cost rate of the organization",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class StatutoryAdminCostRatesHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): StatutoryAdminCostRatesHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<ListRoute, SelectStatutoryAdminCostRates>({
      store: (args) => DbCollectionStatutoryAdminCostRates.create(args),
      resourceKey: "admin+cost+rates",
      build: ({ result: { data: rates, pagination } }) => ({
        data: rates.map(this.#encodeResponse),
        pagination,
      }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, SelectStatutoryAdminCostRates>({
      store: (args) => DbStatutoryAdminCostRates.create(args),
      resourceKey: "admin+cost+rate",
      build: ({ result: rate }) => ({
        rate: nonNullish(rate) ? this.#encodeResponse(rate) : rate,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, SelectStatutoryAdminCostRates>({
      store: (args) => DbCollectionStatutoryAdminCostRates.create(args),
      resourceKey: "admin+cost+rate",
      build: ({ result: rate }) => ({
        rate: this.#encodeResponse(rate),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<
      UpdateRoute,
      SelectStatutoryAdminCostRates,
      SelectStatutoryAdminCostRates["id"]
    >({
      store: (args) => DbStatutoryAdminCostRates.create(args),
      resourceKey: "admin+cost+rate",
      build: ({ result: rate }) => ({
        rate: this.#encodeResponse(rate),
      }),
      pKeySchema:
        ApiSchema.StatutoryAdminCostRates.GetStatutoryAdminCostRatesRequestSchema.shape.id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<
      DeleteRoute,
      SelectStatutoryAdminCostRates,
      SelectStatutoryAdminCostRates["id"]
    >({
      store: (args) => DbStatutoryAdminCostRates.create(args),
      resourceKey: "admin+cost+rate",
      pKeySchema:
        ApiSchema.StatutoryAdminCostRates.GetStatutoryAdminCostRatesRequestSchema.shape.id,
    }),
  };

  #encodeResponse = (rate: SelectStatutoryAdminCostRates) =>
    encodeWithCodecs({
      schema: ApiSchema.StatutoryAdminCostRates.StatutoryAdminCostRatesResponseSchema,
      value: rate,
    });
}
