import type { Cookie } from "~/lib/schemas/cookie";
import { Service } from "./_services";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiListArgs } from "~/lib/api/_api";
import { ApiEmployeesSsr } from "~/lib/api/employees.ssr.api";

export class EmployeesService extends Service {
  private constructor() {
    super();
  }

  static create(): EmployeesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs &
    ApiListArgs<Api["Employees"]["Client"]["GetEmployeesFilters"]>): Promise<
    Result<Api["Employees"]["Client"]["GetEmployeesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployeesSsr.create({ cookie }).list(rest);
    });
  };
}
