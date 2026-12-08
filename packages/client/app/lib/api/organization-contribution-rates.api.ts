import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";
import type { ApiOrganizationContributionRatesWritableArgs } from "~/lib/api/_organization-contribution-rates";

export class ApiOrganizationContributionRates extends AppApi {
  static create(): ApiOrganizationContributionRates {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    orgId,
  }: {
    body: Api["OrganizationContributionRates"]["Client"]["CreateOrganizationContributionRateBody"];
  } & ApiOrganizationsWritableArgs): Promise<
    Api["OrganizationContributionRates"]["Client"]["CreateOrganizationContributionRateResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/payroll/contribution-rates`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema:
            ApiSchema.OrganizationContributionRates.CreateOrganizationContributionRateRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /organizations/${orgId}/payroll/contribution-rates`,
      });
    }

    const result = await response.json();

    return ApiSchema.OrganizationContributionRates.CreateOrganizationContributionRateResponseSchema.parse(
      result,
    );
  };

  update = async ({
    rateId,
    body,
  }: {
    body: Api["OrganizationContributionRates"]["Client"]["UpdateOrganizationContributionRateBody"];
  } & ApiOrganizationContributionRatesWritableArgs): Promise<
    Api["OrganizationContributionRates"]["Client"]["UpdateOrganizationContributionRateResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/contribution-rates/${rateId}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema:
          ApiSchema.OrganizationContributionRates.UpdateOrganizationContributionRateRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/contribution-rates/${rateId}`,
      });
    }

    const result = await response.json();

    return ApiSchema.OrganizationContributionRates.UpdateOrganizationContributionRateResponseSchema.parse(
      result,
    );
  };

  delete = async ({ rateId }: ApiOrganizationContributionRatesWritableArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/contribution-rates/${rateId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/contribution-rates/${rateId}`,
      });
    }
  };
}
