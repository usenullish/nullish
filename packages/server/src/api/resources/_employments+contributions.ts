import {
  DbCollectionEmploymentContributions,
  DbEmploymentContributions,
} from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import { defineChildListHandler } from "../handlers/child/list";
import { defineChildCreateHandler } from "../handlers/child/create";
import { defineDeleteHandler } from "../handlers/root/delete";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import {
  defineDeleteRoute,
  defineListRoute,
  definePostRoute,
} from "./_factories/crud-route-config";

type SelectEmploymentContributions = Records["Payroll"]["EmploymentContributions"]["Select"];

const route = {
  spec: { tag: "EmploymentContributions" },
} as const;

const childRoute = {
  ...route,
  path: "/payroll/employments/{parentId}/contributions",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/employment-contributions",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.EmploymentContributions.GetEmploymentContributionsResponseSchema },
    description: "Retrieve the contributions of an employment",
  },
});

type ListRoute = typeof listRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.EmploymentContributions.CreateEmploymentContributionRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.EmploymentContributions.CreateEmploymentContributionResponseSchema },
    description: "Add a contribution to an employment",
  },
});

type CreateRoute = typeof createRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a contribution of an employment",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class EmploymentContributionsHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): EmploymentContributionsHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
    this.registerRoute({ route: createRoute, handler: this.#create });
    this.registerRoute({ route: deleteRoute, handler: this.#delete });
  }

  readonly #list = defineChildListHandler<ListRoute, SelectEmploymentContributions>({
    store: (args) => DbCollectionEmploymentContributions.create(args),
    resourceKey: "contributions",
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.EmploymentContributions.GetEmploymentContributionsResponseSchema,
        value: result,
      }),
  });

  readonly #create = defineChildCreateHandler<CreateRoute, SelectEmploymentContributions>({
    store: (args) => DbCollectionEmploymentContributions.create(args),
    resourceKey: "contribution",
    build: ({ result: contribution }) => ({
      contribution: encodeWithCodecs({
        schema: ApiSchema.EmploymentContributions.EmploymentContributionResponseSchema,
        value: contribution,
      }),
    }),
  });

  readonly #delete = defineDeleteHandler<
    DeleteRoute,
    SelectEmploymentContributions,
    SelectEmploymentContributions["id"]
  >({
    store: (args) => DbEmploymentContributions.create(args),
    resourceKey: "contribution",
    pKeySchema: ApiSchema.EmploymentContributions.GetEmploymentContributionsRequestSchema.shape.id,
  });
}
