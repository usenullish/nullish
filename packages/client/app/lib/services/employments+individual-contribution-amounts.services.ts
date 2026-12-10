import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiIndividualContributionAmountsSsr } from "~/lib/api/employments+individual-contribution-amounts.ssr.api";
import { ApiIndividualContributionAmounts } from "~/lib/api/employments+individual-contribution-amounts.api";
import type {
  ApiIndividualContributionAmountsGetByIdArgs,
  ApiWithEmploymentIdArgs,
} from "~/lib/api/_employees";
import { Service } from "./_services";

export class IndividualContributionAmountsService extends Service {
  private constructor() {
    super();
  }

  static create(): IndividualContributionAmountsService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiWithEmploymentIdArgs &
    ApiListArgs<
      Api["IndividualContributionAmounts"]["Client"]["GetIndividualContributionAmountsFilters"]
    >): Promise<
    Result<
      Api["IndividualContributionAmounts"]["Client"]["GetIndividualContributionAmountsResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiIndividualContributionAmountsSsr.create({ cookie }).list(rest);
    });
  };

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiIndividualContributionAmountsGetByIdArgs): Promise<
    Result<
      Api["IndividualContributionAmounts"]["Client"]["GetIndividualContributionAmountResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiIndividualContributionAmountsSsr.create({ cookie }).getById({ id });
    });
  };

  create = async ({
    values: body,
    ...rest
  }: {
    values: Api["IndividualContributionAmounts"]["Client"]["CreateIndividualContributionAmountBody"];
  } & ApiWithEmploymentIdArgs): Promise<
    Result<
      Api["IndividualContributionAmounts"]["Client"]["CreateIndividualContributionAmountResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiIndividualContributionAmounts.create().create({ ...rest, body });
    });
  };

  change = async ({
    values: body,
    ...rest
  }: {
    values: Api["IndividualContributionAmounts"]["Client"]["ChangeIndividualContributionAmountBody"];
  } & ApiIndividualContributionAmountsGetByIdArgs): Promise<
    Result<
      Api["IndividualContributionAmounts"]["Client"]["ChangeIndividualContributionAmountResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiIndividualContributionAmounts.create().change({ ...rest, body });
    });
  };

  update = async ({
    values: body,
    ...rest
  }: {
    values: Api["IndividualContributionAmounts"]["Client"]["UpdateIndividualContributionAmountBody"];
  } & ApiIndividualContributionAmountsGetByIdArgs): Promise<
    Result<
      Api["IndividualContributionAmounts"]["Client"]["UpdateIndividualContributionAmountResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiIndividualContributionAmounts.create().update({ ...rest, body });
    });
  };

  delete = async ({ id }: ApiIndividualContributionAmountsGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiIndividualContributionAmounts.create().delete({ id });
    });
  };
}
