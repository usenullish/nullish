import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiPayslipLineContributionSummariesSsr } from "~/lib/api/payslips+line-contribution-summaries.ssr.api";
import type { ApiWithPayslipIdArgs } from "~/lib/api/_payslips";
import { Service } from "./_services";

export class PayslipLineContributionSummariesService extends Service {
  private constructor() {
    super();
  }

  static create(): PayslipLineContributionSummariesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiWithPayslipIdArgs &
    ApiListArgs<
      Api["PayslipLineContributionSummaries"]["Client"]["GetPayslipLineContributionSummariesFilters"]
    >): Promise<
    Result<
      Api["PayslipLineContributionSummaries"]["Client"]["GetPayslipLineContributionSummariesResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiPayslipLineContributionSummariesSsr.create({ cookie }).list(rest);
    });
  };
}
