import { DbEmployeeAges } from "@usenullish/nullish-engine/payroll";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import type { Views } from "@usenullish/nullish-schema/views";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineGetByIdRoute } from "./_factories/crud-route-config";
import { _defineGetByIdHandler } from "../handlers/_get-by-id";

type EmployeeAge = Views["Payroll"]["EmployeeAges"]["Select"];

const getByIdRoute = defineGetByIdRoute({
  spec: { tag: "Payroll" },
  path: "/payroll/employee-ages",
  response: {
    body: { schema: ApiSchema.EmployeeAges.GetEmployeeAgeResponseSchema },
    description:
      "Get the date from which an employee owes the AHV/ALV contributions and the date they retire, by employee id",
  },
});

type GetByIdRoute = typeof getByIdRoute;

@ResourceProvider
export class EmployeeAgesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [getByIdRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): EmployeeAgesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getByIdRoute, handler: this.#getById });
  }

  readonly #getById = _defineGetByIdHandler<GetByIdRoute, EmployeeAge>({
    query: async ({ db, userId, id }) =>
      await DbEmployeeAges.create({ db, userId }).find({ pKey: id }),
    resourceKey: "employeeAge",
    build: ({ result: employeeAge }) => ({
      employeeAge: nonNullish(employeeAge)
        ? encodeWithCodecs({ schema: ApiSchema.EmployeeAges.EmployeeAgeSchema, value: employeeAge })
        : employeeAge,
    }),
  });
}
