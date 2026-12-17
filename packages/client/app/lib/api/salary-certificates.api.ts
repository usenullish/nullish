import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiWithSalaryCertificateIdArgs } from "~/lib/api/_employees";

export class ApiSalaryCertificates extends AppApi {
  static create(): ApiSalaryCertificates {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  issue = async ({
    salaryCertificateId,
    body,
  }: {
    body: Api["SalaryCertificatesIssue"]["Client"]["IssueSalaryCertificateBody"];
  } & ApiWithSalaryCertificateIdArgs): Promise<
    Api["SalaryCertificatesIssue"]["Client"]["IssueSalaryCertificateResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/salary-certificates/${salaryCertificateId}/issue`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema: ApiSchema.SalaryCertificatesIssue.IssueSalaryCertificateRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/salary-certificates/${salaryCertificateId}/issue`,
      });
    }

    const result = await response.json();

    return ApiSchema.SalaryCertificatesIssue.IssueSalaryCertificateResponseSchema.parse(result);
  };
}
