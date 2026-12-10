import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiWagesSsr } from "~/lib/api/employments+wages.ssr.api";
import { ApiWages } from "~/lib/api/employments+wages.api";
import type { ApiWagesGetByIdArgs, ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import { Service } from "./_services";

export class WagesService extends Service {
  private constructor() {
    super();
  }

  static create(): WagesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiWithEmploymentIdArgs &
    ApiListArgs<Api["Wages"]["Client"]["GetWagesFilters"]>): Promise<
    Result<Api["Wages"]["Client"]["GetWagesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiWagesSsr.create({ cookie }).list(rest);
    });
  };

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiWagesGetByIdArgs): Promise<Result<Api["Wages"]["Client"]["GetWageResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiWagesSsr.create({ cookie }).getById({ id });
    });
  };

  create = async ({
    values: body,
    ...rest
  }: {
    values: Api["Wages"]["Client"]["CreateWageBody"];
  } & ApiWithEmploymentIdArgs): Promise<Result<Api["Wages"]["Client"]["CreateWageResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiWages.create().create({ ...rest, body });
    });
  };

  change = async ({
    values: body,
    ...rest
  }: {
    values: Api["Wages"]["Client"]["ChangeWageBody"];
  } & ApiWagesGetByIdArgs): Promise<Result<Api["Wages"]["Client"]["ChangeWageResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiWages.create().change({ ...rest, body });
    });
  };

  update = async ({
    values: body,
    ...rest
  }: {
    values: Api["Wages"]["Client"]["UpdateWageBody"];
  } & ApiWagesGetByIdArgs): Promise<Result<Api["Wages"]["Client"]["UpdateWageResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiWages.create().update({ ...rest, body });
    });
  };

  delete = async ({ id }: ApiWagesGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiWages.create().delete({ id });
    });
  };
}
