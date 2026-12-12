import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiEmployeeAgesSsr } from "~/lib/api/employee-ages.ssr.api";
import type { ApiEmployeesGetByIdArgs } from "~/lib/api/_employees";
import { Service } from "./_services";

export class EmployeeAgesService extends Service {
  private constructor() {
    super();
  }

  static create(): EmployeeAgesService {
    return new this();
  }

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiEmployeesGetByIdArgs): Promise<
    Result<Api["EmployeeAges"]["Client"]["GetEmployeeAgeResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployeeAgesSsr.create({ cookie }).getById({ id });
    });
  };
}
