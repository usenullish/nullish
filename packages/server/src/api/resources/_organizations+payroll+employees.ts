import { DbCollectionEmployees, DbEmployees } from "@usenullish/nullish-engine/payroll";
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

type SelectEmployees = Records["Payroll"]["Employees"]["Select"];

const route = {
  spec: { tag: "Payroll" },
} as const;

const childRoute = {
  ...route,
  path: "/organizations/{parentId}/payroll/employees",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/employees",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: {
        schema: ApiSchema.Employees.GetEmployeesFiltersQuerySchema,
      },
    },
  },
  response: {
    body: { schema: ApiSchema.Employees.GetEmployeesResponseSchema },
    description: "Retrieve the employees of the organization",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: { schema: ApiSchema.Employees.GetEmployeeResponseSchema },
    description: "Get an employee",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.Employees.CreateEmployeeRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.Employees.CreateEmployeeResponseSchema },
    description: "Create an employee",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: { schema: ApiSchema.Employees.UpdateEmployeeRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.Employees.UpdateEmployeeResponseSchema },
    description: "Update an employee",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete an employee",
  },
});

type DeleteRoute = typeof deleteRoute;

const encodeEmployee = (employee: SelectEmployees) =>
  encodeWithCodecs({
    schema: ApiSchema.Employees.EmployeeResponseSchema,
    value: employee,
  });

@ResourceProvider
export class EmployeesHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): EmployeesHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<
      ListRoute,
      SelectEmployees,
      Records["Payroll"]["Employees"]["Filter"]
    >({
      store: (args) => DbCollectionEmployees.create(args),
      resourceKey: "employees",
      filtersSchema: ApiSchema.Employees.GetEmployeesFiltersQuerySchema,
      build: ({ result }) =>
        encodeWithCodecs({
          schema: ApiSchema.Employees.GetEmployeesResponseSchema,
          value: result,
        }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, SelectEmployees>({
      store: (args) => DbEmployees.create(args),
      resourceKey: "employee",
      build: ({ result: employee }) => ({
        employee: nonNullish(employee) ? encodeEmployee(employee) : employee,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, SelectEmployees>({
      store: (args) => DbCollectionEmployees.create(args),
      resourceKey: "employee",
      build: ({ result: employee }) => ({
        employee: encodeEmployee(employee),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<UpdateRoute, SelectEmployees, SelectEmployees["id"]>({
      store: (args) => DbEmployees.create(args),
      resourceKey: "employee",
      build: ({ result: employee }) => ({
        employee: encodeEmployee(employee),
      }),
      pKeySchema: ApiSchema.Employees.GetEmployeesRequestSchema.shape.id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<DeleteRoute, SelectEmployees, SelectEmployees["id"]>({
      store: (args) => DbEmployees.create(args),
      resourceKey: "employee",
      pKeySchema: ApiSchema.Employees.GetEmployeesRequestSchema.shape.id,
    }),
  };
}
