import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiSalaryCertificateAttributesGetByIdArgs } from "~/lib/api/_employees";

export class ApiSalaryCertificateAttributesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiSalaryCertificateAttributesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  getById = async ({
    id,
  }: ApiSalaryCertificateAttributesGetByIdArgs): Promise<
    Api["SalaryCertificateAttributes"]["Client"]["GetSalaryCertificateAttributesResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/salary-certificate-attributes/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/salary-certificate-attributes/${id}`,
      });
    }

    return ApiSchema.SalaryCertificateAttributes.GetSalaryCertificateAttributesResponseSchema.parse(
      await response.json(),
    );
  };
}
