import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";
import type { ApiEmployeesGetByIdArgs } from "~/lib/api/_employees";

export class ApiEmployees extends AppApi {
  static create(): ApiEmployees {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    orgId,
  }: {
    body: Api["Employees"]["Client"]["CreateEmployeeBody"];
  } & ApiOrganizationsWritableArgs): Promise<
    Api["Employees"]["Client"]["CreateEmployeeResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/organizations/${orgId}/payroll/employees`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.Employees.CreateEmployeeRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /organizations/${orgId}/payroll/employees`,
      });
    }

    const result = await response.json();

    return ApiSchema.Employees.CreateEmployeeResponseSchema.parse(result);
  };

  update = async ({
    id,
    body,
  }: {
    body: Api["Employees"]["Client"]["UpdateEmployeeBody"];
  } & ApiEmployeesGetByIdArgs): Promise<Api["Employees"]["Client"]["UpdateEmployeeResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/employees/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.Employees.UpdateEmployeeRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({ response, message: `Cannot patch /payroll/employees/${id}` });
    }

    const result = await response.json();

    return ApiSchema.Employees.UpdateEmployeeResponseSchema.parse(result);
  };

  delete = async ({ id }: ApiEmployeesGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/employees/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({ response, message: `Cannot delete /payroll/employees/${id}` });
    }
  };
}
