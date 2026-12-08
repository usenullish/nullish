import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";
import type { ApiWageTypesWritableArgs } from "~/lib/api/_wage-types";

export class ApiWageTypes extends AppApi {
  static create(): ApiWageTypes {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    orgId,
  }: {
    body: Api["WageTypes"]["Client"]["CreateWageTypeBody"];
  } & ApiOrganizationsWritableArgs): Promise<
    Api["WageTypes"]["Client"]["CreateWageTypeResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/organizations/${orgId}/payroll/wage-types`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.WageTypes.CreateWageTypeRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /organizations/${orgId}/payroll/wage-types`,
      });
    }

    const result = await response.json();

    return ApiSchema.WageTypes.CreateWageTypeResponseSchema.parse(result);
  };

  update = async ({
    wageTypeId,
    body,
  }: {
    body: Api["WageTypes"]["Client"]["UpdateWageTypeBody"];
  } & ApiWageTypesWritableArgs): Promise<Api["WageTypes"]["Client"]["UpdateWageTypeResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/wage-types/${wageTypeId}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.WageTypes.UpdateWageTypeRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/wage-types/${wageTypeId}`,
      });
    }

    const result = await response.json();

    return ApiSchema.WageTypes.UpdateWageTypeResponseSchema.parse(result);
  };

  delete = async ({ wageTypeId }: ApiWageTypesWritableArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/wage-types/${wageTypeId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/wage-types/${wageTypeId}`,
      });
    }
  };
}
