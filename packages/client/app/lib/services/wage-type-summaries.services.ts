import type { Cookie } from "~/lib/schemas/cookie";
import { Service } from "./_services";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiListArgs } from "~/lib/api/_api";
import { ApiWageTypeSummariesSsr } from "~/lib/api/wage-type-summaries.ssr.api";

export class WageTypeSummariesService extends Service {
  private constructor() {
    super();
  }

  static create(): WageTypeSummariesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs &
    ApiListArgs<Api["WageTypeSummaries"]["Client"]["GetWageTypeSummariesFilters"]>): Promise<
    Result<Api["WageTypeSummaries"]["Client"]["GetWageTypeSummariesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiWageTypeSummariesSsr.create({ cookie }).list(rest);
    });
  };

  listAll = async ({
    cookie,
    orgId,
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs): Promise<
    Result<Api["WageTypeSummaries"]["Client"]["GetWageTypeSummariesResponse"]>
  > => {
    return await tryCatch(async () => {
      const api = ApiWageTypeSummariesSsr.create({ cookie });

      const wageTypeSummaries = await this._listAll({
        listFn: async (query) => {
          const { data } = await api.list({ orgId, query });
          return data;
        },
      });

      return { data: wageTypeSummaries };
    });
  };
}
