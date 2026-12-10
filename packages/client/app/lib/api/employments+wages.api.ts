import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiWagesGetByIdArgs, ApiWithEmploymentIdArgs } from "~/lib/api/_employees";

export class ApiWages extends AppApi {
  static create(): ApiWages {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  create = async ({
    employmentId,
    body,
  }: {
    body: Api["Wages"]["Client"]["CreateWageBody"];
  } & ApiWithEmploymentIdArgs): Promise<Api["Wages"]["Client"]["CreateWageResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/employments/${employmentId}/wages`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.Wages.CreateWageRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/employments/${employmentId}/wages`,
      });
    }

    const result = await response.json();

    return ApiSchema.Wages.CreateWageResponseSchema.parse(result);
  };

  change = async ({
    id,
    body,
  }: {
    body: Api["Wages"]["Client"]["ChangeWageBody"];
  } & ApiWagesGetByIdArgs): Promise<Api["Wages"]["Client"]["ChangeWageResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/wages/${id}/change`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.WagesChange.ChangeWageRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/wages/${id}/change`,
      });
    }

    const result = await response.json();

    return ApiSchema.WagesChange.ChangeWageResponseSchema.parse(result);
  };

  update = async ({
    id,
    body,
  }: {
    body: Api["Wages"]["Client"]["UpdateWageBody"];
  } & ApiWagesGetByIdArgs): Promise<Api["Wages"]["Client"]["UpdateWageResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/wages/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.Wages.UpdateWageRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/wages/${id}`,
      });
    }

    const result = await response.json();

    return ApiSchema.Wages.UpdateWageResponseSchema.parse(result);
  };

  delete = async ({ id }: ApiWagesGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/wages/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/wages/${id}`,
      });
    }
  };
}
