import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";

export class ApiInsurances extends AppApi {
  static create(): ApiInsurances {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  update = async ({
    body,
  }: {
    body: Api["InsurancesUpdate"]["Client"]["UpdateInsurancesBody"];
  }): Promise<Api["InsurancesUpdate"]["Client"]["UpdateInsurancesResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/insurances/update`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.InsurancesUpdate.UpdateInsurancesRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: "Cannot post /payroll/insurances/update",
      });
    }

    const result = await response.json();

    return ApiSchema.InsurancesUpdate.UpdateInsurancesResponseSchema.parse(result);
  };
}
