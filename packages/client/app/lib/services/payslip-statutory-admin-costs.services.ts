import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiPayslipStatutoryAdminCostsSsr } from "~/lib/api/payslip-statutory-admin-costs.ssr.api";
import { ApiPayslipStatutoryAdminCosts } from "~/lib/api/payslip-statutory-admin-costs.api";
import type { ApiPayslipStatutoryAdminCostsGetByIdArgs } from "~/lib/api/_payslips";
import { Service } from "./_services";

export class PayslipStatutoryAdminCostsService extends Service {
  private constructor() {
    super();
  }

  static create(): PayslipStatutoryAdminCostsService {
    return new this();
  }

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiPayslipStatutoryAdminCostsGetByIdArgs): Promise<
    Result<Api["PayslipStatutoryAdminCosts"]["Client"]["GetPayslipStatutoryAdminCostResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiPayslipStatutoryAdminCostsSsr.create({ cookie }).getById({ id });
    });
  };

  update = async ({
    values: body,
    ...rest
  }: {
    values: Api["PayslipStatutoryAdminCosts"]["Client"]["UpdatePayslipStatutoryAdminCostBody"];
  } & ApiPayslipStatutoryAdminCostsGetByIdArgs): Promise<
    Result<Api["PayslipStatutoryAdminCosts"]["Client"]["UpdatePayslipStatutoryAdminCostResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiPayslipStatutoryAdminCosts.create().update({ ...rest, body });
    });
  };

  delete = async ({ id }: ApiPayslipStatutoryAdminCostsGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiPayslipStatutoryAdminCosts.create().delete({ id });
    });
  };
}
