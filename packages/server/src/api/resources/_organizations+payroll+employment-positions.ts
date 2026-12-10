import { DbCollectionEmploymentPosition } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute, definePostRoute } from "./_factories/crud-route-config";
import { defineChildListHandler } from "../handlers/child/list";
import { defineChildCreateHandler } from "../handlers/child/create";

type SelectEmploymentPosition = Composites["EmploymentPosition"]["Select"];

const route = {
  spec: { tag: "Employments" },
  path: "/organizations/{parentId}/payroll/employment-positions",
} as const;

const listRoute = defineListRoute({
  ...route,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.EmploymentPosition.GetEmploymentPositionsResponseSchema },
    description: "Retrieve the employments of the organization with their positions",
  },
});

type ListRoute = typeof listRoute;

const createRoute = definePostRoute({
  ...route,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.EmploymentPosition.CreateEmploymentPositionRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.EmploymentPosition.CreateEmploymentPositionResponseSchema },
    description: "Add an employment to an employee with its first position",
  },
});

type CreateRoute = typeof createRoute;

const encodeEmploymentPosition = (employmentPosition: SelectEmploymentPosition) =>
  encodeWithCodecs({
    schema: ApiSchema.EmploymentPosition.EmploymentPositionResponseSchema,
    value: employmentPosition,
  });

@ResourceProvider
export class EmploymentPositionsHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [route.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): EmploymentPositionsHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
    this.registerRoute({ route: createRoute, handler: this.#create });
  }

  readonly #list = defineChildListHandler<ListRoute, SelectEmploymentPosition>({
    store: (args) => DbCollectionEmploymentPosition.create(args),
    resourceKey: "employment+positions",
    build: ({ result: { data, pagination } }) => ({
      data: data.map(encodeEmploymentPosition),
      pagination,
    }),
  });

  readonly #create = defineChildCreateHandler<CreateRoute, SelectEmploymentPosition>({
    store: (args) => DbCollectionEmploymentPosition.create(args),
    resourceKey: "employment+position",
    build: ({ result: employmentPosition }) => ({
      employmentPosition: encodeEmploymentPosition(employmentPosition),
    }),
  });
}
