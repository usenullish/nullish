import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiInsurances } from "~/lib/api/insurances+update.api";
import { Service } from "./_services";

export class InsurancesService extends Service {
  private constructor() {
    super();
  }

  static create(): InsurancesService {
    return new this();
  }

  update = async ({
    values: body,
  }: {
    values: Api["InsurancesUpdate"]["Client"]["UpdateInsurancesBody"];
  }): Promise<Result<Api["InsurancesUpdate"]["Client"]["UpdateInsurancesResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiInsurances.create().update({ body });
    });
  };
}
