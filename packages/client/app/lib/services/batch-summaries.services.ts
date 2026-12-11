import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiBatchSummariesSsr } from "~/lib/api/batch-summaries.ssr.api";
import type { ApiBatchesGetByIdArgs } from "~/lib/api/_batches";
import type { ApiListArgs } from "~/lib/api/_api";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import { Service } from "./_services";

export class BatchSummariesService extends Service {
  private constructor() {
    super();
  }

  static create(): BatchSummariesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs &
    ApiListArgs<Api["BatchSummaries"]["Client"]["GetBatchSummariesFilters"]>): Promise<
    Result<Api["BatchSummaries"]["Client"]["GetBatchSummariesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatchSummariesSsr.create({ cookie }).list(rest);
    });
  };

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiBatchesGetByIdArgs): Promise<
    Result<Api["BatchSummaries"]["Client"]["GetBatchSummaryResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatchSummariesSsr.create({ cookie }).getById({ id });
    });
  };
}
