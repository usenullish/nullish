import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type {
  ApiEmployeeBankRelationsGetByIdArgs,
  ApiWithEmployeeIdArgs,
} from "~/lib/api/_employees";

export class ApiEmployeeBankRelations extends AppApi {
  static create(): ApiEmployeeBankRelations {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    employeeId,
  }: {
    body: Api["EmployeeBankRelations"]["Client"]["CreateEmployeeBankRelationBody"];
  } & ApiWithEmployeeIdArgs): Promise<
    Api["EmployeeBankRelations"]["Client"]["CreateEmployeeBankRelationResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/employees/${employeeId}/bank-relations`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.EmployeeBankRelations.CreateEmployeeBankRelationRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/employees/${employeeId}/bank-relations`,
      });
    }

    const result = await response.json();

    return ApiSchema.EmployeeBankRelations.CreateEmployeeBankRelationResponseSchema.parse(result);
  };

  update = async ({
    id,
    body,
  }: {
    body: Api["EmployeeBankRelations"]["Client"]["UpdateEmployeeBankRelationBody"];
  } & ApiEmployeeBankRelationsGetByIdArgs): Promise<
    Api["EmployeeBankRelations"]["Client"]["UpdateEmployeeBankRelationResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/bank-relations/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.EmployeeBankRelations.UpdateEmployeeBankRelationRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/bank-relations/${id}`,
      });
    }

    const result = await response.json();

    return ApiSchema.EmployeeBankRelations.UpdateEmployeeBankRelationResponseSchema.parse(result);
  };

  delete = async ({ id }: ApiEmployeeBankRelationsGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/bank-relations/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/bank-relations/${id}`,
      });
    }
  };
}
