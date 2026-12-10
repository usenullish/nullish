import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";

export class ApiEmploymentPositions extends AppApi {
  static create(): ApiEmploymentPositions {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    organizationId,
  }: {
    body: Api["EmploymentPosition"]["Client"]["CreateEmploymentPositionBody"];
    organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  }): Promise<Api["EmploymentPosition"]["Client"]["CreateEmploymentPositionResponse"]> => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${organizationId}/payroll/employment-positions`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema: ApiSchema.EmploymentPosition.CreateEmploymentPositionRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /organizations/${organizationId}/payroll/employment-positions`,
      });
    }

    const result = await response.json();

    return ApiSchema.EmploymentPosition.CreateEmploymentPositionResponseSchema.parse(result);
  };
}
