import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiExemptionWaiversSsr } from "~/lib/api/employments+exemption-waivers.ssr.api";
import { ApiExemptionWaivers } from "~/lib/api/employments+exemption-waivers.api";
import type { ApiExemptionWaiversGetByIdArgs, ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import { Service } from "./_services";

export class ExemptionWaiversService extends Service {
  private constructor() {
    super();
  }

  static create(): ExemptionWaiversService {
    return new this();
  }

  listAll = async ({
    cookie,
    employmentId,
  }: {
    cookie: Cookie;
  } & ApiWithEmploymentIdArgs): Promise<
    Result<Api["ExemptionWaivers"]["Client"]["GetExemptionWaiversResponse"]>
  > => {
    return await tryCatch(async () => {
      const api = ApiExemptionWaiversSsr.create({ cookie });

      const waivers = await this._listAll({
        listFn: async (query) => {
          const { data } = await api.list({ employmentId, query });
          return data;
        },
      });

      return { data: waivers };
    });
  };

  create = async ({
    values: body,
    ...rest
  }: {
    values: Api["ExemptionWaivers"]["Client"]["CreateExemptionWaiverBody"];
  } & ApiWithEmploymentIdArgs): Promise<
    Result<Api["ExemptionWaivers"]["Client"]["CreateExemptionWaiverResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiExemptionWaivers.create().create({ ...rest, body });
    });
  };

  update = async ({
    values: body,
    id,
  }: {
    values: Api["ExemptionWaivers"]["Client"]["UpdateExemptionWaiverBody"];
  } & ApiExemptionWaiversGetByIdArgs): Promise<
    Result<Api["ExemptionWaivers"]["Client"]["UpdateExemptionWaiverResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiExemptionWaivers.create().update({ id, body });
    });
  };

  delete = async ({ id }: ApiExemptionWaiversGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiExemptionWaivers.create().delete({ id });
    });
  };
}
