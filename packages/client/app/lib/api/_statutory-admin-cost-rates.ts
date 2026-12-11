import type { Api } from "@usenullish/nullish-schema/server";

export interface ApiStatutoryAdminCostRatesGetByIdArgs {
  id: NonNullable<
    Api["StatutoryAdminCostRates"]["Client"]["GetStatutoryAdminCostRateResponse"]["rate"]
  >["id"];
}

export interface ApiStatutoryAdminCostRatesWritableArgs {
  rateId: Api["StatutoryAdminCostRates"]["Client"]["StatutoryAdminCostRate"]["id"];
}
