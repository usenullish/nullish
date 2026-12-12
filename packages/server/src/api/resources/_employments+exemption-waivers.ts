import {
  DbCollectionExemptionWaivers,
  DbExemptionWaivers,
} from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import { defineChildListHandler } from "../handlers/child/list";
import { defineChildCreateHandler } from "../handlers/child/create";
import { defineUpdateHandler } from "../handlers/root/update";
import { defineDeleteHandler } from "../handlers/root/delete";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import {
  defineDeleteRoute,
  defineListRoute,
  definePatchRoute,
  definePostRoute,
} from "./_factories/crud-route-config";

type SelectExemptionWaivers = Records["Payroll"]["ExemptionWaivers"]["Select"];

const route = {
  spec: { tag: "ExemptionWaivers" },
} as const;

const childRoute = {
  ...route,
  path: "/payroll/employments/{parentId}/exemption-waivers",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/exemption-waivers",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.ExemptionWaivers.GetExemptionWaiversResponseSchema },
    description: "Retrieve the exemption waivers of an employment",
  },
});

type ListRoute = typeof listRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.ExemptionWaivers.CreateExemptionWaiverRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.ExemptionWaivers.CreateExemptionWaiverResponseSchema },
    description: "Add an exemption waiver to an employment",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: { schema: ApiSchema.ExemptionWaivers.UpdateExemptionWaiverRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.ExemptionWaivers.UpdateExemptionWaiverResponseSchema },
    description: "Update an exemption waiver of an employment",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete an exemption waiver of an employment",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class ExemptionWaiversHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): ExemptionWaiversHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
    this.registerRoute({ route: createRoute, handler: this.#create });
    this.registerRoute({ route: updateRoute, handler: this.#update });
    this.registerRoute({ route: deleteRoute, handler: this.#delete });
  }

  readonly #list = defineChildListHandler<ListRoute, SelectExemptionWaivers>({
    store: (args) => DbCollectionExemptionWaivers.create(args),
    resourceKey: "waivers",
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.ExemptionWaivers.GetExemptionWaiversResponseSchema,
        value: result,
      }),
  });

  readonly #create = defineChildCreateHandler<CreateRoute, SelectExemptionWaivers>({
    store: (args) => DbCollectionExemptionWaivers.create(args),
    resourceKey: "waiver",
    build: ({ result: waiver }) => ({
      waiver: encodeWithCodecs({
        schema: ApiSchema.ExemptionWaivers.ExemptionWaiverResponseSchema,
        value: waiver,
      }),
    }),
  });

  readonly #update = defineUpdateHandler<
    UpdateRoute,
    SelectExemptionWaivers,
    SelectExemptionWaivers["id"]
  >({
    store: (args) => DbExemptionWaivers.create(args),
    resourceKey: "waiver",
    build: ({ result: waiver }) => ({
      waiver: encodeWithCodecs({
        schema: ApiSchema.ExemptionWaivers.ExemptionWaiverResponseSchema,
        value: waiver,
      }),
    }),
    pKeySchema: ApiSchema.ExemptionWaivers.GetExemptionWaiversRequestSchema.shape.id,
  });

  readonly #delete = defineDeleteHandler<
    DeleteRoute,
    SelectExemptionWaivers,
    SelectExemptionWaivers["id"]
  >({
    store: (args) => DbExemptionWaivers.create(args),
    resourceKey: "waiver",
    pKeySchema: ApiSchema.ExemptionWaivers.GetExemptionWaiversRequestSchema.shape.id,
  });
}
