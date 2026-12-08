import { DbCollectionWageTypes, DbWageTypes } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { encodeWithCodecs, isInvalidUuid, nonNullish } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import {
  defineDeleteRoute,
  defineGetByIdRoute,
  definePatchRoute,
  definePostRoute,
} from "./_factories/crud-route-config";
import { _defineCreateHandler } from "../handlers/_create";
import { defineGetByIdHandler } from "../handlers/root/get-by-id";
import { defineUpdateHandler } from "../handlers/root/update";
import { defineDeleteHandler } from "../handlers/root/delete";

type SelectWageType = Composites["WageTypes"]["Select"];

const route = {
  spec: { tag: "Payroll" },
} as const;

const childRoute = {
  ...route,
  path: "/organizations/{parentId}/payroll/wage-types",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/wage-types",
} as const;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: { schema: ApiSchema.WageTypes.GetWageTypeResponseSchema },
    description: "Get a wage type with the contributions it is subject to",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.WageTypes.CreateWageTypeRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.WageTypes.CreateWageTypeResponseSchema },
    description: "Create a wage type with the contributions it is subject to",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: { schema: ApiSchema.WageTypes.UpdateWageTypeRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.WageTypes.UpdateWageTypeResponseSchema },
    description: "Update a wage type and, when provided, the contributions it is subject to",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a wage type with its contributions",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class WageTypesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): WageTypesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getByIdRoute, handler: this.#getById });
    this.registerRoute({ route: createRoute, handler: this.#create });
    this.registerRoute({ route: updateRoute, handler: this.#update });
    this.registerRoute({ route: deleteRoute, handler: this.#delete });
  }

  readonly #encodeResponse = (wageType: SelectWageType) =>
    encodeWithCodecs({
      schema: ApiSchema.WageTypes.WageTypeResponseSchema,
      value: wageType,
    });

  readonly #getById = defineGetByIdHandler<GetByIdRoute, SelectWageType>({
    store: (args) => DbWageTypes.create(args),
    resourceKey: "wage+type",
    build: ({ result: wageType }) => ({
      wageType: nonNullish(wageType) ? this.#encodeResponse(wageType) : wageType,
    }),
  });

  readonly #create = _defineCreateHandler<CreateRoute, SelectWageType>({
    insert: async ({ db, userId, context, values }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionWageTypes.create({ db, userId, foreignKeyId: parentId }).insert({
        values,
      });
    },
    resourceKey: "wage+type",
    build: ({ result: wageType }) => ({
      wageType: this.#encodeResponse(wageType),
    }),
  });

  readonly #update = defineUpdateHandler<UpdateRoute, SelectWageType, SelectWageType["id"]>({
    store: (args) => DbWageTypes.create(args),
    resourceKey: "wage+type",
    build: ({ result: wageType }) => ({
      wageType: this.#encodeResponse(wageType),
    }),
    pKeySchema: ApiSchema.WageTypes.GetWageTypesRequestSchema.shape.id,
  });

  readonly #delete = defineDeleteHandler<DeleteRoute, SelectWageType, SelectWageType["id"]>({
    store: (args) => DbWageTypes.create(args),
    resourceKey: "wage+type",
    pKeySchema: ApiSchema.WageTypes.GetWageTypesRequestSchema.shape.id,
  });
}
