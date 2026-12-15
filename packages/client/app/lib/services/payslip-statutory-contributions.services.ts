import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiPayslipStatutoryContributionsSsr } from "~/lib/api/payslip-statutory-contributions.ssr.api";
import { ApiPayslipStatutoryContributions } from "~/lib/api/payslip-statutory-contributions.api";
import type { ApiPayslipStatutoryContributionsGetByIdArgs } from "~/lib/api/_payslips";
import { Service } from "./_services";

export class PayslipStatutoryContributionsService extends Service {
  private constructor() {
    super();
  }

  static create(): PayslipStatutoryContributionsService {
    return new this();
  }

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiPayslipStatutoryContributionsGetByIdArgs): Promise<
    Result<
      Api["PayslipStatutoryContributions"]["Client"]["GetPayslipStatutoryContributionResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiPayslipStatutoryContributionsSsr.create({ cookie }).getById({ id });
    });
  };

  update = async ({
    values: body,
    ...rest
  }: {
    values: Api["PayslipStatutoryContributions"]["Client"]["UpdatePayslipStatutoryContributionBody"];
  } & ApiPayslipStatutoryContributionsGetByIdArgs): Promise<
    Result<
      Api["PayslipStatutoryContributions"]["Client"]["UpdatePayslipStatutoryContributionResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiPayslipStatutoryContributions.create().update({ ...rest, body });
    });
  };

  delete = async ({ id }: ApiPayslipStatutoryContributionsGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiPayslipStatutoryContributions.create().delete({ id });
    });
  };
}
