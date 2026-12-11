import type { Cookie } from "~/lib/schemas/cookie";
import { Service } from "./_services";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiStatutorySettingsSsr } from "~/lib/api/statutory-settings.ssr.api";

export class StatutorySettingsService extends Service {
  private constructor() {
    super();
  }

  static create(): StatutorySettingsService {
    return new this();
  }

  listAll = async (args: {
    cookie: Cookie;
  }): Promise<Result<Api["StatutorySettings"]["Client"]["GetStatutorySettingsResponse"]>> => {
    return await tryCatch(async () => {
      const api = ApiStatutorySettingsSsr.create(args);

      const settings = await this._listAll({
        query: { ...this._listFirstPageQuery, sort: { field: "startOn", direction: "asc" } },
        listFn: async (query) => {
          const { data } = await api.list({ query });
          return data;
        },
      });

      return { data: settings };
    });
  };
}
