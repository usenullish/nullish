import { DbCollectionProfiles, DbProfiles } from "@usenullish/nullish-engine/billing";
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
  spec: { tag: "Client Billing Profiles" },
} as const;

const childRoute = {
  ...route,
  path: "/billing/clients/{parentId}/profiles",
} as const;

const rootRoute = {
  ...route,
  path: "/billing/profiles",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.Profiles.GetProfilesResponseSchema },
    description: "Retrieve a list of client billing profiles",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: { schema: ApiSchema.Profiles.GetProfileResponseSchema },
    description: "Get a client billing profile",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.Profiles.CreateProfileRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.Profiles.CreateProfileResponseSchema },
    description: "Create a client billing profile",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: { schema: ApiSchema.Profiles.UpdateProfileRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.Profiles.UpdateProfileResponseSchema },
    description: "Update a client billing profile",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a client billing profile",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class ProfilesHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): ProfilesHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<ListRoute, Records["Billing"]["Profiles"]["Select"]>({
      store: (args) => DbCollectionProfiles.create(args),
      resourceKey: "profiles",
      build: ({ result: { data: profiles, pagination } }) => ({
        data: profiles.map(encodeAuditFieldsResponse),
        pagination,
      }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, Records["Billing"]["Profiles"]["Select"]>({
      store: (args) => DbProfiles.create(args),
      resourceKey: "profile",
      build: ({ result: profile }) => ({
        profile: nonNullish(profile) ? encodeAuditFieldsResponse(profile) : profile,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, Records["Billing"]["Profiles"]["Select"]>({
      store: (args) => DbCollectionProfiles.create(args),
      resourceKey: "profile",
      build: ({ result: profile }) => ({
        profile: encodeAuditFieldsResponse(profile),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<
      UpdateRoute,
      Records["Billing"]["Profiles"]["Select"],
      Records["Billing"]["Profiles"]["Select"]["id"]
    >({
      store: (args) => DbProfiles.create(args),
      resourceKey: "profile",
      build: ({ result: profile }) => ({
        profile: encodeAuditFieldsResponse(profile),
      }),
      pKeySchema: ApiSchema.Profiles.GetProfilesRequestSchema.shape.id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<
      DeleteRoute,
      Records["Billing"]["Profiles"]["Select"],
      Records["Billing"]["Profiles"]["Select"]["id"]
    >({
      store: (args) => DbProfiles.create(args),
      resourceKey: "profile",
      pKeySchema: ApiSchema.Profiles.GetProfilesRequestSchema.shape.id,
    }),
  };
}
