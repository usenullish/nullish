import {
  DbClientBillingSettings,
  DbCollectionClientBillingSettings,
} from "@usenullish/nullish-engine/billing";
import {
  ApiSchema,
  CommonSchema,
  encodeAuditFieldsResponse,
} from "@usenullish/nullish-schema/server";
import { defineChildListHandler } from "../handlers/child/list";
import { defineGetByIdHandler } from "../handlers/root/get-by-id";
import { defineChildCreateHandler } from "../handlers/child/create";
import { defineUpdateHandler } from "../handlers/root/update";
import { defineDeleteHandler } from "../handlers/root/delete";
import { nonNullish } from "@usenullish/nullish-common";
import { CrudResource } from "./_factories/crud-resource";
import { type ResourceArgs, ResourceProvider } from "./_factories/resource";
import type { Records } from "@usenullish/nullish-schema/records";
import {
  definePostRoute,
  defineGetByIdRoute,
  defineListRoute,
  definePatchRoute,
  defineDeleteRoute,
} from "./_factories/crud-route-config";

const route = {
  spec: { tag: "Client Billing Settings" },
} as const;

const childRoute = {
  ...route,
  path: "/billing/clients/{parentId}/billing-settings",
} as const;

const rootRoute = {
  ...route,
  path: "/billing/client-billing-settings",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.ClientBillingSettings.GetClientBillingSettingsResponseSchema },
    description: "Retrieve a list of client billing settings",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: { schema: ApiSchema.ClientBillingSettings.GetClientBillingSettingResponseSchema },
    description: "Get a client billing setting",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.ClientBillingSettings.CreateClientBillingSettingRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.ClientBillingSettings.CreateClientBillingSettingResponseSchema },
    description: "Create a client billing setting",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: { schema: ApiSchema.ClientBillingSettings.UpdateClientBillingSettingRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.ClientBillingSettings.UpdateClientBillingSettingResponseSchema },
    description: "Update a client billing setting",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a client billing setting",
  },
});

type DeleteRoute = typeof deleteRoute;

type SelectClientBillingSettings = Records["Billing"]["ClientBillingSettings"]["Select"];

@ResourceProvider
export class ClientBillingSettingsHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): ClientBillingSettingsHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<ListRoute, SelectClientBillingSettings>({
      store: (args) => DbCollectionClientBillingSettings.create(args),
      resourceKey: "client-billing-settings",
      build: ({ result: { data: settings, pagination } }) => ({
        data: settings.map(encodeAuditFieldsResponse),
        pagination,
      }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, SelectClientBillingSettings>({
      store: (args) => DbClientBillingSettings.create(args),
      resourceKey: "client-billing-setting",
      build: ({ result: setting }) => ({
        setting: nonNullish(setting) ? encodeAuditFieldsResponse(setting) : setting,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, SelectClientBillingSettings>({
      store: (args) => DbCollectionClientBillingSettings.create(args),
      resourceKey: "client-billing-setting",
      build: ({ result: setting }) => ({
        setting: encodeAuditFieldsResponse(setting),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<
      UpdateRoute,
      SelectClientBillingSettings,
      SelectClientBillingSettings["id"]
    >({
      store: (args) => DbClientBillingSettings.create(args),
      resourceKey: "client-billing-setting",
      build: ({ result: setting }) => ({
        setting: encodeAuditFieldsResponse(setting),
      }),
      pKeySchema: ApiSchema.ClientBillingSettings.GetClientBillingSettingsRequestSchema.shape.id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<
      DeleteRoute,
      SelectClientBillingSettings,
      SelectClientBillingSettings["id"]
    >({
      store: (args) => DbClientBillingSettings.create(args),
      resourceKey: "client-billing-setting",
      pKeySchema: ApiSchema.ClientBillingSettings.GetClientBillingSettingsRequestSchema.shape.id,
    }),
  };
}
