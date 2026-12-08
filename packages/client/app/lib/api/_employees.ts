import type { Api } from "@usenullish/nullish-schema/server";

export interface ApiEmployeesGetByIdArgs {
  id: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>["id"];
}
