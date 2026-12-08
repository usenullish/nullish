import type { Api } from "@usenullish/nullish-schema/server";

export interface ApiOrganizationContributionRatesGetByIdArgs {
  id: NonNullable<
    Api["OrganizationContributionRates"]["Client"]["GetOrganizationContributionRateResponse"]["rate"]
  >["id"];
}

export interface ApiOrganizationContributionRatesWritableArgs {
  rateId: Api["OrganizationContributionRates"]["Client"]["OrganizationContributionRate"]["id"];
}
