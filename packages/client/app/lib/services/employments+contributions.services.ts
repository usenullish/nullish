import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiEmploymentContributionsSsr } from "~/lib/api/employments+contributions.ssr.api";
import { ApiEmploymentContributions } from "~/lib/api/employments+contributions.api";
import type {
  ApiEmploymentContributionsGetByIdArgs,
  ApiWithEmploymentIdArgs,
} from "~/lib/api/_employees";
import { Service } from "./_services";

export class EmploymentContributionsService extends Service {
  private constructor() {
    super();
  }

  static create(): EmploymentContributionsService {
    return new this();
  }

  listAll = async ({
    cookie,
    employmentId,
  }: {
    cookie: Cookie;
  } & ApiWithEmploymentIdArgs): Promise<
    Result<Api["EmploymentContributions"]["Client"]["GetEmploymentContributionsResponse"]>
  > => {
    return await tryCatch(async () => {
      const api = ApiEmploymentContributionsSsr.create({ cookie });

      const contributions = await this._listAll({
        listFn: async (query) => {
          const { data } = await api.list({ employmentId, query });
          return data;
        },
      });

      return { data: contributions };
    });
  };

  create = async ({
    values: body,
    ...rest
  }: {
    values: Api["EmploymentContributions"]["Client"]["CreateEmploymentContributionBody"];
  } & ApiWithEmploymentIdArgs): Promise<
    Result<Api["EmploymentContributions"]["Client"]["CreateEmploymentContributionResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiEmploymentContributions.create().create({ ...rest, body });
    });
  };

  delete = async ({ id }: ApiEmploymentContributionsGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiEmploymentContributions.create().delete({ id });
    });
  };
}
