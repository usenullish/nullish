import { DbCollectionWages, DbWages } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import { defineChildListHandler } from "../handlers/child/list";
import { defineGetByIdHandler } from "../handlers/root/get-by-id";
import { defineChildCreateHandler } from "../handlers/child/create";
import { defineUpdateHandler } from "../handlers/root/update";
import { defineDeleteHandler } from "../handlers/root/delete";
import { CrudResource } from "./_factories/crud-resource";
import { type ResourceArgs, ResourceProvider } from "./_factories/resource";
import {
  defineDeleteRoute,
  defineGetByIdRoute,
  defineListRoute,
  definePatchRoute,
  definePostRoute,
} from "./_factories/crud-route-config";

type SelectWages = Records["Payroll"]["Wages"]["Select"];

const route = {
  spec: { tag: "Wages" },
} as const;

const childRoute = {
  ...route,
  path: "/payroll/employments/{parentId}/wages",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/wages",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: { filters: { schema: ApiSchema.Wages.GetWagesFiltersQuerySchema } },
  },
  response: {
    body: { schema: ApiSchema.Wages.GetWagesResponseSchema },
    description: "Retrieve the wages of an employment",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: { schema: ApiSchema.Wages.GetWageResponseSchema },
    description: "Get a wage of an employment",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.Wages.CreateWageRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.Wages.CreateWageResponseSchema },
    description: "Add a wage to an employment",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: { schema: ApiSchema.Wages.UpdateWageRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.Wages.UpdateWageResponseSchema },
    description: "Update a wage of an employment",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a wage of an employment",
  },
});

type DeleteRoute = typeof deleteRoute;

const encodeWage = (wage: SelectWages) =>
  encodeWithCodecs({
    schema: ApiSchema.Wages.WageResponseSchema,
    value: wage,
  });

@ResourceProvider
export class WagesHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): WagesHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<ListRoute, SelectWages, Records["Payroll"]["Wages"]["Filter"]>({
      store: (args) => DbCollectionWages.create(args),
      resourceKey: "wages",
      filtersSchema: ApiSchema.Wages.GetWagesFiltersQuerySchema,
      build: ({ result }) =>
        encodeWithCodecs({
          schema: ApiSchema.Wages.GetWagesResponseSchema,
          value: result,
        }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, SelectWages>({
      store: (args) => DbWages.create(args),
      resourceKey: "wage",
      build: ({ result: wage }) => ({
        wage: nonNullish(wage) ? encodeWage(wage) : wage,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, SelectWages>({
      store: (args) => DbCollectionWages.create(args),
      resourceKey: "wage",
      build: ({ result: wage }) => ({
        wage: encodeWage(wage),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<UpdateRoute, SelectWages, SelectWages["id"]>({
      store: (args) => DbWages.create(args),
      resourceKey: "wage",
      build: ({ result: wage }) => ({
        wage: encodeWage(wage),
      }),
      pKeySchema: ApiSchema.Wages.GetWagesRequestSchema.shape.id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<DeleteRoute, SelectWages, SelectWages["id"]>({
      store: (args) => DbWages.create(args),
      resourceKey: "wage",
      pKeySchema: ApiSchema.Wages.GetWagesRequestSchema.shape.id,
    }),
  };
}
