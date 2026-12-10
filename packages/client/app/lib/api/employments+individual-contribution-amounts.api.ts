import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type {
  ApiIndividualContributionAmountsGetByIdArgs,
  ApiWithEmploymentIdArgs,
} from "~/lib/api/_employees";

export class ApiIndividualContributionAmounts extends AppApi {
  static create(): ApiIndividualContributionAmounts {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  create = async ({
    employmentId,
    body,
  }: {
    body: Api["IndividualContributionAmounts"]["Client"]["CreateIndividualContributionAmountBody"];
  } & ApiWithEmploymentIdArgs): Promise<
    Api["IndividualContributionAmounts"]["Client"]["CreateIndividualContributionAmountResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/employments/${employmentId}/individual-contribution-amounts`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema:
            ApiSchema.IndividualContributionAmounts.CreateIndividualContributionAmountRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/employments/${employmentId}/individual-contribution-amounts`,
      });
    }

    const result = await response.json();

    return ApiSchema.IndividualContributionAmounts.CreateIndividualContributionAmountResponseSchema.parse(
      result,
    );
  };

  change = async ({
    id,
    body,
  }: {
    body: Api["IndividualContributionAmounts"]["Client"]["ChangeIndividualContributionAmountBody"];
  } & ApiIndividualContributionAmountsGetByIdArgs): Promise<
    Api["IndividualContributionAmounts"]["Client"]["ChangeIndividualContributionAmountResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/individual-contribution-amounts/${id}/change`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema:
            ApiSchema.IndividualContributionAmountsChange
              .ChangeIndividualContributionAmountRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/individual-contribution-amounts/${id}/change`,
      });
    }

    const result = await response.json();

    return ApiSchema.IndividualContributionAmountsChange.ChangeIndividualContributionAmountResponseSchema.parse(
      result,
    );
  };

  update = async ({
    id,
    body,
  }: {
    body: Api["IndividualContributionAmounts"]["Client"]["UpdateIndividualContributionAmountBody"];
  } & ApiIndividualContributionAmountsGetByIdArgs): Promise<
    Api["IndividualContributionAmounts"]["Client"]["UpdateIndividualContributionAmountResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/individual-contribution-amounts/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema:
          ApiSchema.IndividualContributionAmounts.UpdateIndividualContributionAmountRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/individual-contribution-amounts/${id}`,
      });
    }

    const result = await response.json();

    return ApiSchema.IndividualContributionAmounts.UpdateIndividualContributionAmountResponseSchema.parse(
      result,
    );
  };

  delete = async ({ id }: ApiIndividualContributionAmountsGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/individual-contribution-amounts/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/individual-contribution-amounts/${id}`,
      });
    }
  };
}
