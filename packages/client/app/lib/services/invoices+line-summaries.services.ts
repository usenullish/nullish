import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiInvoicesLineSummariesSsr } from "~/lib/api/invoices+line-summaries.ssr.api";
import type { ApiInvoicesGetByIdArgs } from "~/lib/api/_invoices";
import { Service } from "./_services";

export class LineSummariesService extends Service {
  private constructor() {
    super();
  }

  static create(): LineSummariesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiInvoicesGetByIdArgs &
    ApiListArgs<Api["InvoicesLineSummaries"]["Client"]["GetLineSummariesFilters"]>): Promise<
    Result<Api["InvoicesLineSummaries"]["Client"]["GetLineSummariesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiInvoicesLineSummariesSsr.create({ cookie }).list(rest);
    });
  };
}
