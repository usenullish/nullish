import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiEmployeeBankRelationsSsr } from "~/lib/api/employees+bank-relations.ssr.api";
import { ApiEmployeeBankRelations } from "~/lib/api/employees+bank-relations.api";
import type {
  ApiEmployeeBankRelationsGetByIdArgs,
  ApiEmployeesGetByIdArgs,
  ApiWithEmployeeIdArgs,
} from "~/lib/api/_employees";
import { Service } from "./_services";

export class EmployeeBankRelationsService extends Service {
  private constructor() {
    super();
  }

  static create(): EmployeeBankRelationsService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiEmployeesGetByIdArgs &
    ApiListArgs<
      Api["EmployeeBankRelations"]["Client"]["GetEmployeeBankRelationsFilters"]
    >): Promise<
    Result<Api["EmployeeBankRelations"]["Client"]["GetEmployeeBankRelationsResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployeeBankRelationsSsr.create({ cookie }).list(rest);
    });
  };

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiEmployeeBankRelationsGetByIdArgs): Promise<
    Result<Api["EmployeeBankRelations"]["Client"]["GetEmployeeBankRelationResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployeeBankRelationsSsr.create({ cookie }).getById({ id });
    });
  };

  submit = async ({
    employeeId,
    bankRelation: body,
  }: {
    bankRelation: Api["EmployeeBankRelations"]["Client"]["CreateEmployeeBankRelationBody"];
  } & ApiWithEmployeeIdArgs): Promise<
    Result<Api["EmployeeBankRelations"]["Client"]["CreateEmployeeBankRelationResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployeeBankRelations.create().submit({ body, employeeId });
    });
  };

  update = async ({
    values: body,
    ...rest
  }: {
    values: Api["EmployeeBankRelations"]["Client"]["UpdateEmployeeBankRelationBody"];
  } & ApiEmployeeBankRelationsGetByIdArgs): Promise<
    Result<Api["EmployeeBankRelations"]["Client"]["UpdateEmployeeBankRelationResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployeeBankRelations.create().update({ ...rest, body });
    });
  };

  delete = async ({ id }: ApiEmployeeBankRelationsGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiEmployeeBankRelations.create().delete({ id });
    });
  };
}
