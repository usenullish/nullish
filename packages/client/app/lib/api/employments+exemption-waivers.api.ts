import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiExemptionWaiversGetByIdArgs, ApiWithEmploymentIdArgs } from "~/lib/api/_employees";

export class ApiExemptionWaivers extends AppApi {
  static create(): ApiExemptionWaivers {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  create = async ({
    employmentId,
    body,
  }: {
    body: Api["ExemptionWaivers"]["Client"]["CreateExemptionWaiverBody"];
  } & ApiWithEmploymentIdArgs): Promise<
    Api["ExemptionWaivers"]["Client"]["CreateExemptionWaiverResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/employments/${employmentId}/exemption-waivers`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema: ApiSchema.ExemptionWaivers.CreateExemptionWaiverRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/employments/${employmentId}/exemption-waivers`,
      });
    }

    const result = await response.json();

    return ApiSchema.ExemptionWaivers.CreateExemptionWaiverResponseSchema.parse(result);
  };

  update = async ({
    id,
    body,
  }: {
    body: Api["ExemptionWaivers"]["Client"]["UpdateExemptionWaiverBody"];
  } & ApiExemptionWaiversGetByIdArgs): Promise<
    Api["ExemptionWaivers"]["Client"]["UpdateExemptionWaiverResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/exemption-waivers/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.ExemptionWaivers.UpdateExemptionWaiverRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/exemption-waivers/${id}`,
      });
    }

    const result = await response.json();

    return ApiSchema.ExemptionWaivers.UpdateExemptionWaiverResponseSchema.parse(result);
  };

  delete = async ({ id }: ApiExemptionWaiversGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/exemption-waivers/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/exemption-waivers/${id}`,
      });
    }
  };
}
