import { DbCollectionPositions, DbPositions } from "@usenullish/nullish-engine/payroll";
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

type SelectPositions = Records["Payroll"]["Positions"]["Select"];

const route = {
  spec: { tag: "Positions" },
} as const;

const childRoute = {
  ...route,
  path: "/payroll/employments/{parentId}/positions",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/positions",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: { filters: { schema: ApiSchema.Positions.GetPositionsFiltersQuerySchema } },
  },
  response: {
    body: { schema: ApiSchema.Positions.GetPositionsResponseSchema },
    description: "Retrieve the positions of an employment",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: { schema: ApiSchema.Positions.GetPositionResponseSchema },
    description: "Get a position of an employment",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.Positions.CreatePositionRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.Positions.CreatePositionResponseSchema },
    description: "Add a position to an employment",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: { schema: ApiSchema.Positions.UpdatePositionRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.Positions.UpdatePositionResponseSchema },
    description: "Update a position of an employment",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a position of an employment",
  },
});

type DeleteRoute = typeof deleteRoute;

const encodePosition = (position: SelectPositions) =>
  encodeWithCodecs({
    schema: ApiSchema.Positions.PositionResponseSchema,
    value: position,
  });

@ResourceProvider
export class PositionsHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): PositionsHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<
      ListRoute,
      SelectPositions,
      Records["Payroll"]["Positions"]["Filter"]
    >({
      store: (args) => DbCollectionPositions.create(args),
      resourceKey: "positions",
      filtersSchema: ApiSchema.Positions.GetPositionsFiltersQuerySchema,
      build: ({ result }) =>
        encodeWithCodecs({
          schema: ApiSchema.Positions.GetPositionsResponseSchema,
          value: result,
        }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, SelectPositions>({
      store: (args) => DbPositions.create(args),
      resourceKey: "position",
      build: ({ result: position }) => ({
        position: nonNullish(position) ? encodePosition(position) : position,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, SelectPositions>({
      store: (args) => DbCollectionPositions.create(args),
      resourceKey: "position",
      build: ({ result: position }) => ({
        position: encodePosition(position),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<UpdateRoute, SelectPositions, SelectPositions["id"]>({
      store: (args) => DbPositions.create(args),
      resourceKey: "position",
      build: ({ result: position }) => ({
        position: encodePosition(position),
      }),
      pKeySchema: ApiSchema.Positions.GetPositionsRequestSchema.shape.id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<DeleteRoute, SelectPositions, SelectPositions["id"]>({
      store: (args) => DbPositions.create(args),
      resourceKey: "position",
      pKeySchema: ApiSchema.Positions.GetPositionsRequestSchema.shape.id,
    }),
  };
}
