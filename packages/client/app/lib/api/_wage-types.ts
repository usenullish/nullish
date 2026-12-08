import type { Api } from "@usenullish/nullish-schema/server";

export interface ApiWageTypesGetByIdArgs {
  id: NonNullable<Api["WageTypes"]["Client"]["GetWageTypeResponse"]["wageType"]>["id"];
}

export interface ApiWageTypesWritableArgs {
  wageTypeId: Api["WageTypes"]["Client"]["WageType"]["id"];
}
