import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type {
  ApiEmploymentContributionsGetByIdArgs,
  ApiWithEmploymentIdArgs,
} from "~/lib/api/_employees";

export class ApiEmploymentContributions extends AppApi {
  static create(): ApiEmploymentContributions {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  create = async ({
    employmentId,
    body,
  }: {
    body: Api["EmploymentContributions"]["Client"]["CreateEmploymentContributionBody"];
  } & ApiWithEmploymentIdArgs): Promise<
    Api["EmploymentContributions"]["Client"]["CreateEmploymentContributionResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/employments/${employmentId}/contributions`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema: ApiSchema.EmploymentContributions.CreateEmploymentContributionRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/employments/${employmentId}/contributions`,
      });
    }

    const result = await response.json();

    return ApiSchema.EmploymentContributions.CreateEmploymentContributionResponseSchema.parse(
      result,
    );
  };

  delete = async ({ id }: ApiEmploymentContributionsGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/employment-contributions/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/employment-contributions/${id}`,
      });
    }
  };
}
