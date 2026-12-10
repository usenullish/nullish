import {
  DbCollectionIndividualContributionAmounts,
  DbIndividualContributionAmounts,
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

type SelectIndividualContributionAmounts =
  Records["Payroll"]["IndividualContributionAmounts"]["Select"];

const route = {
  spec: { tag: "IndividualContributionAmounts" },
} as const;

const childRoute = {
  ...route,
  path: "/payroll/employments/{parentId}/individual-contribution-amounts",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/individual-contribution-amounts",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: {
        schema:
          ApiSchema.IndividualContributionAmounts
            .GetIndividualContributionAmountsFiltersQuerySchema,
      },
    },
  },
  response: {
    body: {
      schema:
        ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsResponseSchema,
    },
    description: "Retrieve the individual contribution amounts of an employment",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: {
      schema: ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountResponseSchema,
    },
    description: "Get an individual contribution amount of an employment",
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
      schema:
        ApiSchema.IndividualContributionAmounts.CreateIndividualContributionAmountRequestSchema,
    },
  },
  response: {
    body: {
      schema:
        ApiSchema.IndividualContributionAmounts.CreateIndividualContributionAmountResponseSchema,
    },
    description: "Add an individual contribution amount to an employment",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: {
      schema:
        ApiSchema.IndividualContributionAmounts.UpdateIndividualContributionAmountRequestSchema,
    },
  },
  response: {
    body: {
      schema:
        ApiSchema.IndividualContributionAmounts.UpdateIndividualContributionAmountResponseSchema,
    },
    description: "Update an individual contribution amount of an employment",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete an individual contribution amount of an employment",
  },
});

type DeleteRoute = typeof deleteRoute;

const encodeIndividualContributionAmount = (amount: SelectIndividualContributionAmounts) =>
  encodeWithCodecs({
    schema: ApiSchema.IndividualContributionAmounts.IndividualContributionAmountResponseSchema,
    value: amount,
  });

@ResourceProvider
export class IndividualContributionAmountsHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): IndividualContributionAmountsHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<
      ListRoute,
      SelectIndividualContributionAmounts,
      Records["Payroll"]["IndividualContributionAmounts"]["Filter"]
    >({
      store: (args) => DbCollectionIndividualContributionAmounts.create(args),
      resourceKey: "individualContributionAmounts",
      filtersSchema:
        ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsFiltersQuerySchema,
      build: ({ result }) =>
        encodeWithCodecs({
          schema:
            ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsResponseSchema,
          value: result,
        }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, SelectIndividualContributionAmounts>({
      store: (args) => DbIndividualContributionAmounts.create(args),
      resourceKey: "amount",
      build: ({ result: amount }) => ({
        amount: nonNullish(amount) ? encodeIndividualContributionAmount(amount) : amount,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, SelectIndividualContributionAmounts>({
      store: (args) => DbCollectionIndividualContributionAmounts.create(args),
      resourceKey: "amount",
      build: ({ result: amount }) => ({
        amount: encodeIndividualContributionAmount(amount),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<
      UpdateRoute,
      SelectIndividualContributionAmounts,
      SelectIndividualContributionAmounts["id"]
    >({
      store: (args) => DbIndividualContributionAmounts.create(args),
      resourceKey: "amount",
      build: ({ result: amount }) => ({
        amount: encodeIndividualContributionAmount(amount),
      }),
      pKeySchema:
        ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsRequestSchema.shape
          .id,
    }),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<
      DeleteRoute,
      SelectIndividualContributionAmounts,
      SelectIndividualContributionAmounts["id"]
    >({
      store: (args) => DbIndividualContributionAmounts.create(args),
      resourceKey: "amount",
      pKeySchema:
        ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsRequestSchema.shape
          .id,
    }),
  };
}
