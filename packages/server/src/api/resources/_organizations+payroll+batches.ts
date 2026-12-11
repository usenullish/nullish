import { DbCollectionBatches, DbBatches } from "@usenullish/nullish-engine/payroll";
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

type SelectBatches = Records["Payroll"]["Batches"]["Select"];

const route = {
  spec: { tag: "Payroll" },
} as const;

const childRoute = {
  ...route,
  path: "/organizations/{parentId}/payroll/batches",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/batches",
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
      schema: ApiSchema.Batches.GetBatchesResponseSchema,
    },
    description: "Retrieve the payroll batches of the organization",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: {
      schema: ApiSchema.Batches.GetBatchResponseSchema,
    },
    description: "Get a payroll batch of the organization",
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
      schema: ApiSchema.Batches.CreateBatchRequestSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.Batches.CreateBatchResponseSchema,
    },
    description: "Create a payroll batch of the organization",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: {
      schema: ApiSchema.Batches.UpdateBatchRequestSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.Batches.UpdateBatchResponseSchema,
    },
    description: "Update a payroll batch of the organization",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a payroll batch of the organization",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class BatchesHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): BatchesHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<ListRoute, SelectBatches>({
      store: (args) => DbCollectionBatches.create(args),
      resourceKey: "batches",
      build: ({ result: { data: batches, pagination } }) => ({
        data: batches.map(this.#encodeResponse),
        pagination,
      }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, SelectBatches>({
      store: (args) => DbBatches.create(args),
      resourceKey: "batch",
      build: ({ result: batch }) => ({
        batch: nonNullish(batch) ? this.#encodeResponse(batch) : batch,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, SelectBatches>({
      store: (args) => DbCollectionBatches.create(args),
      resourceKey: "batch",
      build: ({ result: batch }) => ({
        batch: this.#encodeResponse(batch),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<UpdateRoute, SelectBatches, SelectBatches["id"]>({
      store: (args) => DbBatches.create(args),
      resourceKey: "batch",
      build: ({ result: batch }) => ({
        batch: this.#encodeResponse(batch),
      }),
      pKeySchema: ApiSchema.Batches.GetBatchesRequestSchema.shape.id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<DeleteRoute, SelectBatches, SelectBatches["id"]>({
      store: (args) => DbBatches.create(args),
      resourceKey: "batch",
      pKeySchema: ApiSchema.Batches.GetBatchesRequestSchema.shape.id,
    }),
  };

  #encodeResponse = (batch: SelectBatches) =>
    encodeWithCodecs({
      schema: ApiSchema.Batches.BatchResponseSchema,
      value: batch,
    });
}
