import {
  DbCollectionEmployeeBankRelations,
  DbEmployeeBankRelations,
} from "@usenullish/nullish-engine/payroll";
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

type SelectBankRelations = Records["Payroll"]["EmployeeBankRelations"]["Select"];

const route = {
  spec: { tag: "Employee Bank Accounts" },
} as const;

const childRoute = {
  ...route,
  path: "/payroll/employees/{parentId}/bank-relations",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/bank-relations",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: {
        schema: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsFiltersQuerySchema,
      },
    },
  },
  response: {
    body: { schema: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsResponseSchema },
    description: "Retrieve the bank accounts of an employee",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: { schema: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationResponseSchema },
    description: "Get a bank account of an employee",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.EmployeeBankRelations.CreateEmployeeBankRelationRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.EmployeeBankRelations.CreateEmployeeBankRelationResponseSchema },
    description: "Add a bank account to an employee",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: { schema: ApiSchema.EmployeeBankRelations.UpdateEmployeeBankRelationRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.EmployeeBankRelations.UpdateEmployeeBankRelationResponseSchema },
    description: "Update or disable a bank account of an employee",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a bank account of an employee",
  },
});

type DeleteRoute = typeof deleteRoute;

const encodeBankRelation = (bankRelation: SelectBankRelations) =>
  encodeWithCodecs({
    schema: ApiSchema.EmployeeBankRelations.EmployeeBankRelationResponseSchema,
    value: bankRelation,
  });

@ResourceProvider
export class EmployeeBankRelationsHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): EmployeeBankRelationsHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<
      ListRoute,
      SelectBankRelations,
      Records["Payroll"]["EmployeeBankRelations"]["Filter"]
    >({
      store: (args) => DbCollectionEmployeeBankRelations.create(args),
      resourceKey: "bankRelations",
      filtersSchema: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsFiltersQuerySchema,
      build: ({ result }) =>
        encodeWithCodecs({
          schema: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsResponseSchema,
          value: result,
        }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, SelectBankRelations>({
      store: (args) => DbEmployeeBankRelations.create(args),
      resourceKey: "bankRelation",
      build: ({ result: bankRelation }) => ({
        bankRelation: nonNullish(bankRelation) ? encodeBankRelation(bankRelation) : bankRelation,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, SelectBankRelations>({
      store: (args) => DbCollectionEmployeeBankRelations.create(args),
      resourceKey: "bankRelation",
      build: ({ result: bankRelation }) => ({
        bankRelation: encodeBankRelation(bankRelation),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<UpdateRoute, SelectBankRelations, SelectBankRelations["id"]>({
      store: (args) => DbEmployeeBankRelations.create(args),
      resourceKey: "bankRelation",
      build: ({ result: bankRelation }) => ({
        bankRelation: encodeBankRelation(bankRelation),
      }),
      pKeySchema: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsRequestSchema.shape.id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<DeleteRoute, SelectBankRelations, SelectBankRelations["id"]>({
      store: (args) => DbEmployeeBankRelations.create(args),
      resourceKey: "bankRelation",
      pKeySchema: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsRequestSchema.shape.id,
    }),
  };
}
