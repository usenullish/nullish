import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiOrganizationContributionRatesSsr } from "~/lib/api/organization-contribution-rates.ssr.api";
import { ApiOrganizationContributionRates } from "~/lib/api/organization-contribution-rates.api";
import type {
  ApiOrganizationContributionRatesGetByIdArgs,
  ApiOrganizationContributionRatesWritableArgs,
} from "~/lib/api/_organization-contribution-rates";
import { Service } from "./_services";

export class OrganizationContributionRatesService extends Service {
  private constructor() {
    super();
  }

  static create(): OrganizationContributionRatesService {
    return new this();
  }

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiOrganizationContributionRatesGetByIdArgs): Promise<
    Result<
      Api["OrganizationContributionRates"]["Client"]["GetOrganizationContributionRateResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiOrganizationContributionRatesSsr.create({ cookie }).getById({ id });
    });
  };

  submit = async ({
    rate,
    organizationId,
  }: {
    rate: Api["OrganizationContributionRates"]["Client"]["CreateOrganizationContributionRateBody"];
    organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  }): Promise<
    Result<
      Api["OrganizationContributionRates"]["Client"]["CreateOrganizationContributionRateResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiOrganizationContributionRates.create().submit({
        body: rate,
        orgId: organizationId,
      });
    });
  };

  update = async ({
    values: body,
    rateId,
  }: {
    values: Api["OrganizationContributionRates"]["Client"]["UpdateOrganizationContributionRateBody"];
  } & ApiOrganizationContributionRatesWritableArgs): Promise<
    Result<
      Api["OrganizationContributionRates"]["Client"]["UpdateOrganizationContributionRateResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiOrganizationContributionRates.create().update({ rateId, body });
    });
  };

  delete = async ({
    rateId,
  }: ApiOrganizationContributionRatesWritableArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiOrganizationContributionRates.create().delete({ rateId });
    });
  };
}
