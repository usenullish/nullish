import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";
import type { ApiStatutoryAdminCostRatesWritableArgs } from "~/lib/api/_statutory-admin-cost-rates";

export class ApiStatutoryAdminCostRates extends AppApi {
  static create(): ApiStatutoryAdminCostRates {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    orgId,
  }: {
    body: Api["StatutoryAdminCostRates"]["Client"]["CreateStatutoryAdminCostRateBody"];
  } & ApiOrganizationsWritableArgs): Promise<
    Api["StatutoryAdminCostRates"]["Client"]["CreateStatutoryAdminCostRateResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/organizations/${orgId}/payroll/admin-cost-rates`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.StatutoryAdminCostRates.CreateStatutoryAdminCostRateRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /organizations/${orgId}/payroll/admin-cost-rates`,
      });
    }

    const result = await response.json();

    return ApiSchema.StatutoryAdminCostRates.CreateStatutoryAdminCostRateResponseSchema.parse(
      result,
    );
  };

  update = async ({
    rateId,
    body,
  }: {
    body: Api["StatutoryAdminCostRates"]["Client"]["UpdateStatutoryAdminCostRateBody"];
  } & ApiStatutoryAdminCostRatesWritableArgs): Promise<
    Api["StatutoryAdminCostRates"]["Client"]["UpdateStatutoryAdminCostRateResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/admin-cost-rates/${rateId}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.StatutoryAdminCostRates.UpdateStatutoryAdminCostRateRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/admin-cost-rates/${rateId}`,
      });
    }

    const result = await response.json();

    return ApiSchema.StatutoryAdminCostRates.UpdateStatutoryAdminCostRateResponseSchema.parse(
      result,
    );
  };

  delete = async ({ rateId }: ApiStatutoryAdminCostRatesWritableArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/admin-cost-rates/${rateId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/admin-cost-rates/${rateId}`,
      });
    }
  };
}
