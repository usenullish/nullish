import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { EmployeesService } from "~/lib/services/employees.services";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class EmployeesServer extends ServerLoader {
  #service = EmployeesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): EmployeesServer {
    return new EmployeesServer({ context: "employees" });
  }

  async getEmployee(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["Employees"]["Client"]["GetEmployeeResponse"]>> {
    return await this._loadNestedWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the employee",
        missingId: "Missing employee ID",
      },
      loaderWithIdsFn: this.#service.getById,
    });
  }

  async listEmployees(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["Employees"]["Client"]["GetEmployeesResponse"]>> {
    return await this._loadListNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the employees",
      defaultSort: { field: "lastName", direction: "asc" },
      filtersSchema: ApiSchema.Employees.GetEmployeesFiltersQuerySchema,
      loaderWithOrgIdFn: this.#service.list,
    });
  }
}
