import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiSalaryCertificateAttributesSsr } from "~/lib/api/salary-certificate-attributes.ssr.api";
import { ApiSalaryCertificateAttributes } from "~/lib/api/salary-certificate-attributes.api";
import type { ApiSalaryCertificateAttributesGetByIdArgs } from "~/lib/api/_employees";
import { Service } from "./_services";

export class SalaryCertificateAttributesService extends Service {
  private constructor() {
    super();
  }

  static create(): SalaryCertificateAttributesService {
    return new this();
  }

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiSalaryCertificateAttributesGetByIdArgs): Promise<
    Result<Api["SalaryCertificateAttributes"]["Client"]["GetSalaryCertificateAttributesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiSalaryCertificateAttributesSsr.create({ cookie }).getById({ id });
    });
  };

  update = async ({
    values: body,
    ...rest
  }: {
    values: Api["SalaryCertificateAttributes"]["Client"]["UpdateSalaryCertificateAttributesBody"];
  } & ApiSalaryCertificateAttributesGetByIdArgs): Promise<
    Result<
      Api["SalaryCertificateAttributes"]["Client"]["UpdateSalaryCertificateAttributesResponse"]
    >
  > => {
    return await tryCatch(async () => {
      return await ApiSalaryCertificateAttributes.create().update({ ...rest, body });
    });
  };
}
