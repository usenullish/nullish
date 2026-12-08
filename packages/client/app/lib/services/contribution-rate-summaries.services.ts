import type { Cookie } from "~/lib/schemas/cookie";
import { Service } from "./_services";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiListArgs } from "~/lib/api/_api";
import { ApiContributionRateSummariesSsr } from "~/lib/api/contribution-rate-summaries.ssr.api";

export class ContributionRateSummariesService extends Service {
  private constructor() {
    super();
  }

  static create(): ContributionRateSummariesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs &
    ApiListArgs<
      Api["ContributionRateSummaries"]["Client"]["GetContributionRateSummariesFilters"]
    >): Promise<
    Result<Api["ContributionRateSummaries"]["Client"]["GetContributionRateSummariesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiContributionRateSummariesSsr.create({ cookie }).list(rest);
    });
  };
}
