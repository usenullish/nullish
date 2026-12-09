import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiEmploymentsGetByIdArgs, ApiWithEmployeeIdArgs } from "~/lib/api/_employees";

export class ApiEmployments extends AppApi {
  static create(): ApiEmployments {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    employeeId,
  }: {
    body: Api["Employments"]["Client"]["CreateEmploymentBody"];
  } & ApiWithEmployeeIdArgs): Promise<Api["Employments"]["Client"]["CreateEmploymentResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/employees/${employeeId}/employments`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.Employments.CreateEmploymentRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/employees/${employeeId}/employments`,
      });
    }

    const result = await response.json();

    return ApiSchema.Employments.CreateEmploymentResponseSchema.parse(result);
  };

  update = async ({
    id,
    body,
  }: {
    body: Api["Employments"]["Client"]["UpdateEmploymentBody"];
  } & ApiEmploymentsGetByIdArgs): Promise<
    Api["Employments"]["Client"]["UpdateEmploymentResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/employments/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.Employments.UpdateEmploymentRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/employments/${id}`,
      });
    }

    const result = await response.json();

    return ApiSchema.Employments.UpdateEmploymentResponseSchema.parse(result);
  };

  delete = async ({ id }: ApiEmploymentsGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/employments/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/employments/${id}`,
      });
    }
  };
}
