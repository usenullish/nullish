import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiPositionsSsr } from "~/lib/api/employments+positions.ssr.api";
import { ApiPositions } from "~/lib/api/employments+positions.api";
import type { ApiPositionsGetByIdArgs, ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import { Service } from "./_services";

export class PositionsService extends Service {
  private constructor() {
    super();
  }

  static create(): PositionsService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiWithEmploymentIdArgs &
    ApiListArgs<Api["Positions"]["Client"]["GetPositionsFilters"]>): Promise<
    Result<Api["Positions"]["Client"]["GetPositionsResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiPositionsSsr.create({ cookie }).list(rest);
    });
  };

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiPositionsGetByIdArgs): Promise<
    Result<Api["Positions"]["Client"]["GetPositionResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiPositionsSsr.create({ cookie }).getById({ id });
    });
  };

  change = async ({
    values: body,
    ...rest
  }: {
    values: Api["Positions"]["Client"]["ChangePositionBody"];
  } & ApiPositionsGetByIdArgs): Promise<
    Result<Api["Positions"]["Client"]["ChangePositionResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiPositions.create().change({ ...rest, body });
    });
  };

  update = async ({
    values: body,
    ...rest
  }: {
    values: Api["Positions"]["Client"]["UpdatePositionBody"];
  } & ApiPositionsGetByIdArgs): Promise<
    Result<Api["Positions"]["Client"]["UpdatePositionResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiPositions.create().update({ ...rest, body });
    });
  };

  delete = async ({ id }: ApiPositionsGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiPositions.create().delete({ id });
    });
  };
}
