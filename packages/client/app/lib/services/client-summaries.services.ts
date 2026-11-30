import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiClientSummariesSsr } from "~/lib/api/client-summaries.ssr.api";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import { Service } from "./_services";

export class ClientSummariesService extends Service {
  private constructor() {
    super();
  }

  static create(): ClientSummariesService {
    return new this();
  }

  listAll = async ({
    cookie,
    orgId,
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs): Promise<
    Result<Api["ClientSummaries"]["Client"]["GetClientSummariesResponse"]>
  > => {
    return await tryCatch(async () => {
      const api = ApiClientSummariesSsr.create({ cookie });

      const clientSummaries = await this._listAll({
        listFn: async (query) => {
          const { data: clientSummaries } = await api.list({ orgId, query });
          return clientSummaries;
        },
      });

      return { data: clientSummaries };
    });
  };
}
