import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiSalaryCertificates } from "~/lib/api/salary-certificates.api";
import type { ApiWithSalaryCertificateIdArgs } from "~/lib/api/_employees";
import { Service } from "./_services";

export class SalaryCertificatesService extends Service {
  private constructor() {
    super();
  }

  static create(): SalaryCertificatesService {
    return new this();
  }

  issue = async ({
    salaryCertificateId,
    values: body,
  }: {
    values: Api["SalaryCertificatesIssue"]["Client"]["IssueSalaryCertificateBody"];
  } & ApiWithSalaryCertificateIdArgs): Promise<
    Result<Api["SalaryCertificatesIssue"]["Client"]["IssueSalaryCertificateResponse"]>
  > => {
    return await tryCatch(
      async () => await ApiSalaryCertificates.create().issue({ salaryCertificateId, body }),
    );
  };
}
