import type { Cookie } from "~/lib/schemas/cookie";
import { Service } from "./_services";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiStatutoryAgesSsr } from "~/lib/api/statutory-ages.ssr.api";

export class StatutoryAgesService extends Service {
  private constructor() {
    super();
  }

  static create(): StatutoryAgesService {
    return new this();
  }

  listAll = async (args: {
    cookie: Cookie;
  }): Promise<Result<Api["StatutoryAges"]["Client"]["GetStatutoryAgesResponse"]>> => {
    return await tryCatch(async () => {
      const api = ApiStatutoryAgesSsr.create(args);

      const ages = await this._listAll({
        query: { ...this._listFirstPageQuery, sort: { field: "startOn", direction: "asc" } },
        listFn: async (query) => {
          const { data } = await api.list({ query });
          return data;
        },
      });

      return { data: ages };
    });
  };
}
