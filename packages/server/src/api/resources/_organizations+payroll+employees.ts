import type { DbCollectionStore } from "@usenullish/nullish-engine";
import { DbCollectionEmployees } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs, isInvalidUuid } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";

type SelectEmployees = Records["Payroll"]["Employees"]["Select"];
type FilterEmployees = Records["Payroll"]["Employees"]["Filter"];

const listRoute = defineListRoute({
  spec: { tag: "Payroll" },
  path: "/organizations/{parentId}/payroll/employees",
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

@ResourceProvider
export class EmployeesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): EmployeesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = _defineListHandler<ListRoute, SelectEmployees, FilterEmployees>({
    query: async ({ db, userId, context, pagination, sort, filters }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      const store: Pick<
        DbCollectionStore<SelectEmployees, never, string, FilterEmployees>,
        "list"
      > = DbCollectionEmployees.create({
        db,
        userId,
        foreignKeyId: parentId,
      });

      return await store.list({ pagination, sort, filters });
    },
    resourceKey: "employees",
    filtersSchema: ApiSchema.Employees.GetEmployeesFiltersQuerySchema,
    build: ({ result }) =>
      encodeWithCodecs({
        schema: ApiSchema.Employees.GetEmployeesResponseSchema,
        value: result,
      }),
  });
}
