import type { Cookie } from "~/lib/schemas/cookie";
import { Service } from "./_services";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiListArgs } from "~/lib/api/_api";
import { ApiInsuranceSummariesSsr } from "~/lib/api/insurance-summaries.ssr.api";

export class InsuranceSummariesService extends Service {
  private constructor() {
    super();
  }

  static create(): InsuranceSummariesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs &
    ApiListArgs<Api["InsuranceSummaries"]["Client"]["GetInsuranceSummariesFilters"]>): Promise<
    Result<Api["InsuranceSummaries"]["Client"]["GetInsuranceSummariesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiInsuranceSummariesSsr.create({ cookie }).list(rest);
    });
  };
}
