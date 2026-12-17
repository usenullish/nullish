import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiEmployeesSalaryCertificateSummariesSsr } from "~/lib/api/employees+salary-certificate-summaries.ssr.api";
import type { ApiEmployeesGetByIdArgs } from "~/lib/api/_employees";
import { Service } from "./_services";

export class SalaryCertificateSummariesService extends Service {
  private constructor() {
    super();
  }

  static create(): SalaryCertificateSummariesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiEmployeesGetByIdArgs &
    ApiListArgs): Promise<
    Result<Api["SalaryCertificateSummaries"]["Client"]["GetSalaryCertificateSummariesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmployeesSalaryCertificateSummariesSsr.create({ cookie }).list(rest);
    });
  };
}
