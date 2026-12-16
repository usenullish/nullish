import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiSalaryCertificateAttributesGetByIdArgs } from "~/lib/api/_employees";

export class ApiSalaryCertificateAttributes extends AppApi {
  static create(): ApiSalaryCertificateAttributes {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  update = async ({
    id,
    body,
  }: {
    body: Api["SalaryCertificateAttributes"]["Client"]["UpdateSalaryCertificateAttributesBody"];
  } & ApiSalaryCertificateAttributesGetByIdArgs): Promise<
    Api["SalaryCertificateAttributes"]["Client"]["UpdateSalaryCertificateAttributesResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/salary-certificate-attributes/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema:
          ApiSchema.SalaryCertificateAttributes.UpdateSalaryCertificateAttributesRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/salary-certificate-attributes/${id}`,
      });
    }

    return ApiSchema.SalaryCertificateAttributes.UpdateSalaryCertificateAttributesResponseSchema.parse(
      await response.json(),
    );
  };
}
