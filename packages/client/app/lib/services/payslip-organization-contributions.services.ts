import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiPayslipOrganizationContributionsSsr } from "~/lib/api/payslip-organization-contributions.ssr.api";
import { ApiPayslipOrganizationContributions } from "~/lib/api/payslip-organization-contributions.api";
import type { ApiPayslipOrganizationContributionsGetByIdArgs } from "~/lib/api/_payslips";
import { Service } from "./_services";

export class PayslipOrganizationContributionsService extends Service {
  private constructor() {
    super();
  }

  static create(): PayslipOrganizationContributionsService {
    return new this();
  }

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiPayslipOrganizationContributionsGetByIdArgs): Promise<
    Result<
      Api["PayslipOrganizationContributions"]["Client"]["GetPayslipOrganizationContributionResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiPayslipOrganizationContributionsSsr.create({ cookie }).getById({ id });
    });
  };

  update = async ({
    values: body,
    ...rest
  }: {
    values: Api["PayslipOrganizationContributions"]["Client"]["UpdatePayslipOrganizationContributionBody"];
  } & ApiPayslipOrganizationContributionsGetByIdArgs): Promise<
    Result<
      Api["PayslipOrganizationContributions"]["Client"]["UpdatePayslipOrganizationContributionResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiPayslipOrganizationContributions.create().update({ ...rest, body });
    });
  };

  delete = async ({
    id,
  }: ApiPayslipOrganizationContributionsGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiPayslipOrganizationContributions.create().delete({ id });
    });
  };
}
