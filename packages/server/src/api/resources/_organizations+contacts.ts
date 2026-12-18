import {
  DbCollectionOrganizationContacts,
  DbOrganizationContacts,
} from "@usenullish/nullish-engine/core";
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
  spec: { tag: "Organization Contacts" },
} as const;

const childRoute = {
  ...route,
  path: "/organizations/{parentId}/contacts",
} as const;

const rootRoute = {
  ...route,
  path: "/contacts",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: { schema: ApiSchema.OrganizationContacts.GetOrganizationContactsFiltersQuerySchema },
    },
  },
  response: {
    body: { schema: ApiSchema.OrganizationContacts.GetOrganizationContactsResponseSchema },
    description: "Retrieve a list of organization contacts",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: { schema: ApiSchema.OrganizationContacts.GetOrganizationContactResponseSchema },
    description: "Get a organization contact",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.OrganizationContacts.CreateOrganizationContactRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.OrganizationContacts.CreateOrganizationContactResponseSchema },
    description: "Create a organization contact",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: { schema: ApiSchema.OrganizationContacts.UpdateOrganizationContactRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.OrganizationContacts.UpdateOrganizationContactResponseSchema },
    description: "Update a organization contact",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a contact",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class OrganizationContactsHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): OrganizationContactsHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<
      ListRoute,
      Records["Core"]["OrganizationContacts"]["Select"],
      Records["Core"]["OrganizationContacts"]["Filter"]
    >({
      store: (args) => DbCollectionOrganizationContacts.create(args),
      resourceKey: "contacts",
      filtersSchema: ApiSchema.OrganizationContacts.GetOrganizationContactsFiltersQuerySchema,
      build: ({ result: { data: contacts, pagination } }) => ({
        data: contacts.map(encodeAuditFieldsResponse),
        pagination,
      }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, Records["Core"]["OrganizationContacts"]["Select"]>({
      store: (args) => DbOrganizationContacts.create(args),
      resourceKey: "contact",
      build: ({ result: contact }) => ({
        contact: nonNullish(contact) ? encodeAuditFieldsResponse(contact) : contact,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<
      CreateRoute,
      Records["Core"]["OrganizationContacts"]["Select"]
    >({
      store: (args) => DbCollectionOrganizationContacts.create(args),
      resourceKey: "contact",
      build: ({ result: contact }) => ({
        contact: encodeAuditFieldsResponse(contact),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<
      UpdateRoute,
      Records["Core"]["OrganizationContacts"]["Select"],
      Records["Core"]["OrganizationContacts"]["Select"]["id"]
    >({
      store: (args) => DbOrganizationContacts.create(args),
      resourceKey: "contact",
      build: ({ result: contact }) => ({
        contact: encodeAuditFieldsResponse(contact),
      }),
      pKeySchema: ApiSchema.OrganizationContacts.GetOrganizationContactsRequestSchema.shape.id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<
      DeleteRoute,
      Records["Core"]["OrganizationContacts"]["Select"],
      Records["Core"]["OrganizationContacts"]["Select"]["id"]
    >({
      store: (args) => DbOrganizationContacts.create(args),
      resourceKey: "contact",
      pKeySchema: ApiSchema.OrganizationContacts.GetOrganizationContactsRequestSchema.shape.id,
    }),
  };
}
