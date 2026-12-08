import type { Cookie } from "~/lib/schemas/cookie";
import { Service } from "./_services";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiListArgs } from "~/lib/api/_api";
import { ApiEmployeesSsr } from "~/lib/api/employees.ssr.api";
import { ApiEmployees } from "~/lib/api/employees.api";
import type { ApiEmployeesGetByIdArgs } from "~/lib/api/_employees";

export class EmployeesService extends Service {
  private constructor() {
    super();
  }

  static create(): EmployeesService {
    return new this();
  }

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiEmployeesGetByIdArgs): Promise<
    Result<Api["Employees"]["Client"]["GetEmployeeResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployeesSsr.create({ cookie }).getById({ id });
    });
  };

  submit = async ({
    employee,
    organizationId,
  }: {
    employee: Api["Employees"]["Client"]["CreateEmployeeBody"];
    organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  }): Promise<Result<Api["Employees"]["Client"]["CreateEmployeeResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiEmployees.create().submit({ body: employee, orgId: organizationId });
    });
  };

  update = async ({
    values: body,
    id,
  }: {
    values: Api["Employees"]["Client"]["UpdateEmployeeBody"];
  } & ApiEmployeesGetByIdArgs): Promise<
    Result<Api["Employees"]["Client"]["UpdateEmployeeResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployees.create().update({ id, body });
    });
  };

  delete = async ({ id }: ApiEmployeesGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiEmployees.create().delete({ id });
    });
  };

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
