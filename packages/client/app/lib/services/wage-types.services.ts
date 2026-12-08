import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiWageTypesSsr } from "~/lib/api/wage-types.ssr.api";
import { ApiWageTypes } from "~/lib/api/wage-types.api";
import type { ApiWageTypesGetByIdArgs, ApiWageTypesWritableArgs } from "~/lib/api/_wage-types";
import { Service } from "./_services";

export class WageTypesService extends Service {
  private constructor() {
    super();
  }

  static create(): WageTypesService {
    return new this();
  }

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiWageTypesGetByIdArgs): Promise<
    Result<Api["WageTypes"]["Client"]["GetWageTypeResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiWageTypesSsr.create({ cookie }).getById({ id });
    });
  };

  submit = async ({
    wageType,
    organizationId,
  }: {
    wageType: Api["WageTypes"]["Client"]["CreateWageTypeBody"];
    organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  }): Promise<Result<Api["WageTypes"]["Client"]["CreateWageTypeResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiWageTypes.create().submit({ body: wageType, orgId: organizationId });
    });
  };

  update = async ({
    values: body,
    wageTypeId,
  }: {
    values: Api["WageTypes"]["Client"]["UpdateWageTypeBody"];
  } & ApiWageTypesWritableArgs): Promise<
    Result<Api["WageTypes"]["Client"]["UpdateWageTypeResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiWageTypes.create().update({ wageTypeId, body });
    });
  };

  delete = async ({ wageTypeId }: ApiWageTypesWritableArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiWageTypes.create().delete({ wageTypeId });
    });
  };
}
