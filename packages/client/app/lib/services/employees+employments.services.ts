import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiEmploymentsSsr } from "~/lib/api/employees+employments.ssr.api";
import { ApiEmployments } from "~/lib/api/employees+employments.api";
import type {
  ApiEmploymentsGetByIdArgs,
  ApiEmployeesGetByIdArgs,
  ApiWithEmployeeIdArgs,
} from "~/lib/api/_employees";
import { Service } from "./_services";

export class EmploymentsService extends Service {
  private constructor() {
    super();
  }

  static create(): EmploymentsService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiEmployeesGetByIdArgs &
    ApiListArgs<Api["Employments"]["Client"]["GetEmploymentsFilters"]>): Promise<
    Result<Api["Employments"]["Client"]["GetEmploymentsResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmploymentsSsr.create({ cookie }).list(rest);
    });
  };

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiEmploymentsGetByIdArgs): Promise<
    Result<Api["Employments"]["Client"]["GetEmploymentResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmploymentsSsr.create({ cookie }).getById({ id });
    });
  };

  submit = async ({
    employeeId,
    employment: body,
  }: {
    employment: Api["Employments"]["Client"]["CreateEmploymentBody"];
  } & ApiWithEmployeeIdArgs): Promise<
    Result<Api["Employments"]["Client"]["CreateEmploymentResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployments.create().submit({ body, employeeId });
    });
  };

  update = async ({
    values: body,
    ...rest
  }: {
    values: Api["Employments"]["Client"]["UpdateEmploymentBody"];
  } & ApiEmploymentsGetByIdArgs): Promise<
    Result<Api["Employments"]["Client"]["UpdateEmploymentResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployments.create().update({ ...rest, body });
    });
  };

  delete = async ({ id }: ApiEmploymentsGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiEmployments.create().delete({ id });
    });
  };
}
