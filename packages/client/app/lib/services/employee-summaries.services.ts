import type { Cookie } from "~/lib/schemas/cookie";
import { Service } from "./_services";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiListArgs } from "~/lib/api/_api";
import { ApiEmployeeSummariesSsr } from "~/lib/api/employee-summaries.ssr.api";

export class EmployeeSummariesService extends Service {
  private constructor() {
    super();
  }

  static create(): EmployeeSummariesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs &
    ApiListArgs<Api["EmployeeSummaries"]["Client"]["GetEmployeeSummariesFilters"]>): Promise<
    Result<Api["EmployeeSummaries"]["Client"]["GetEmployeeSummariesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployeeSummariesSsr.create({ cookie }).list(rest);
    });
  };
}
