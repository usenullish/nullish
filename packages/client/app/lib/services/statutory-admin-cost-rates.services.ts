import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiStatutoryAdminCostRatesSsr } from "~/lib/api/statutory-admin-cost-rates.ssr.api";
import { ApiStatutoryAdminCostRates } from "~/lib/api/statutory-admin-cost-rates.api";
import type {
  ApiStatutoryAdminCostRatesGetByIdArgs,
  ApiStatutoryAdminCostRatesWritableArgs,
} from "~/lib/api/_statutory-admin-cost-rates";
import { Service } from "./_services";

export class StatutoryAdminCostRatesService extends Service {
  private constructor() {
    super();
  }

  static create(): StatutoryAdminCostRatesService {
    return new this();
  }

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiStatutoryAdminCostRatesGetByIdArgs): Promise<
    Result<Api["StatutoryAdminCostRates"]["Client"]["GetStatutoryAdminCostRateResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiStatutoryAdminCostRatesSsr.create({ cookie }).getById({ id });
    });
  };

  submit = async ({
    rate,
    organizationId,
  }: {
    rate: Api["StatutoryAdminCostRates"]["Client"]["CreateStatutoryAdminCostRateBody"];
    organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  }): Promise<
    Result<Api["StatutoryAdminCostRates"]["Client"]["CreateStatutoryAdminCostRateResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiStatutoryAdminCostRates.create().submit({
        body: rate,
        orgId: organizationId,
      });
    });
  };

  update = async ({
    values: body,
    rateId,
  }: {
    values: Api["StatutoryAdminCostRates"]["Client"]["UpdateStatutoryAdminCostRateBody"];
  } & ApiStatutoryAdminCostRatesWritableArgs): Promise<
    Result<Api["StatutoryAdminCostRates"]["Client"]["UpdateStatutoryAdminCostRateResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiStatutoryAdminCostRates.create().update({ rateId, body });
    });
  };

  delete = async ({ rateId }: ApiStatutoryAdminCostRatesWritableArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiStatutoryAdminCostRates.create().delete({ rateId });
    });
  };
}
