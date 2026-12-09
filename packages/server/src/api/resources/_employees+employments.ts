import { DbCollectionEmployments, DbEmployments } from "@usenullish/nullish-engine/payroll";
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

type SelectEmployments = Records["Payroll"]["Employments"]["Select"];

const route = {
  spec: { tag: "Employments" },
} as const;

const childRoute = {
  ...route,
  path: "/payroll/employees/{parentId}/employments",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/employments",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: { filters: { schema: ApiSchema.Employments.GetEmploymentsFiltersQuerySchema } },
  },
  response: {
    body: { schema: ApiSchema.Employments.GetEmploymentsResponseSchema },
    description: "Retrieve the employments of an employee",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: { schema: ApiSchema.Employments.GetEmploymentResponseSchema },
    description: "Get an employment of an employee",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.Employments.CreateEmploymentRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.Employments.CreateEmploymentResponseSchema },
    description: "Add an employment to an employee",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: { schema: ApiSchema.Employments.UpdateEmploymentRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.Employments.UpdateEmploymentResponseSchema },
    description: "Update an employment of an employee",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete an employment of an employee",
  },
});

type DeleteRoute = typeof deleteRoute;

const encodeEmployment = (employment: SelectEmployments) =>
  encodeWithCodecs({
    schema: ApiSchema.Employments.EmploymentResponseSchema,
    value: employment,
  });

@ResourceProvider
export class EmploymentsHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): EmploymentsHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<
      ListRoute,
      SelectEmployments,
      Records["Payroll"]["Employments"]["Filter"]
    >({
      store: (args) => DbCollectionEmployments.create(args),
      resourceKey: "employments",
      filtersSchema: ApiSchema.Employments.GetEmploymentsFiltersQuerySchema,
      build: ({ result }) =>
        encodeWithCodecs({
          schema: ApiSchema.Employments.GetEmploymentsResponseSchema,
          value: result,
        }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, SelectEmployments>({
      store: (args) => DbEmployments.create(args),
      resourceKey: "employment",
      build: ({ result: employment }) => ({
        employment: nonNullish(employment) ? encodeEmployment(employment) : employment,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, SelectEmployments>({
      store: (args) => DbCollectionEmployments.create(args),
      resourceKey: "employment",
      build: ({ result: employment }) => ({
        employment: encodeEmployment(employment),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<UpdateRoute, SelectEmployments, SelectEmployments["id"]>({
      store: (args) => DbEmployments.create(args),
      resourceKey: "employment",
      build: ({ result: employment }) => ({
        employment: encodeEmployment(employment),
      }),
      pKeySchema: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<DeleteRoute, SelectEmployments, SelectEmployments["id"]>({
      store: (args) => DbEmployments.create(args),
      resourceKey: "employment",
      pKeySchema: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
    }),
  };
}
