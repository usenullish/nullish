import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiBatchesPayslipSummariesSsr } from "~/lib/api/batches+payslip-summaries.ssr.api";
import type { ApiBatchesGetByIdArgs } from "~/lib/api/_batches";
import { Service } from "./_services";

export class PayslipSummariesService extends Service {
  private constructor() {
    super();
  }

  static create(): PayslipSummariesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiBatchesGetByIdArgs &
    ApiListArgs): Promise<
    Result<Api["PayslipSummaries"]["Client"]["GetPayslipSummariesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatchesPayslipSummariesSsr.create({ cookie }).list(rest);
    });
  };
}
