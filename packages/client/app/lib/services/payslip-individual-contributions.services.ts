import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiPayslipIndividualContributionsSsr } from "~/lib/api/payslip-individual-contributions.ssr.api";
import { ApiPayslipIndividualContributions } from "~/lib/api/payslip-individual-contributions.api";
import type { ApiPayslipIndividualContributionsGetByIdArgs } from "~/lib/api/_payslips";
import { Service } from "./_services";

export class PayslipIndividualContributionsService extends Service {
  private constructor() {
    super();
  }

  static create(): PayslipIndividualContributionsService {
    return new this();
  }

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiPayslipIndividualContributionsGetByIdArgs): Promise<
    Result<
      Api["PayslipIndividualContributions"]["Client"]["GetPayslipIndividualContributionResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiPayslipIndividualContributionsSsr.create({ cookie }).getById({ id });
    });
  };

  updateAmount = async ({
    values: body,
    ...rest
  }: {
    values: Api["PayslipIndividualContributions"]["Client"]["UpdatePayslipIndividualContributionBody"];
  } & ApiPayslipIndividualContributionsGetByIdArgs): Promise<
    Result<
      Api["PayslipIndividualContributions"]["Client"]["UpdatePayslipIndividualContributionResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiPayslipIndividualContributions.create().updateAmount({ ...rest, body });
    });
  };

  delete = async ({ id }: ApiPayslipIndividualContributionsGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiPayslipIndividualContributions.create().delete({ id });
    });
  };
}
