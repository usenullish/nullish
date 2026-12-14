import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiPayslipLinesSsr } from "~/lib/api/payslips+lines.ssr.api";
import type { ApiWithPayslipIdArgs } from "~/lib/api/_payslips";
import { Service } from "./_services";

export class PayslipLinesService extends Service {
  private constructor() {
    super();
  }

  static create(): PayslipLinesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiWithPayslipIdArgs &
    ApiListArgs): Promise<Result<Api["PayslipLines"]["Client"]["GetPayslipLinesResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiPayslipLinesSsr.create({ cookie }).list(rest);
    });
  };
}
