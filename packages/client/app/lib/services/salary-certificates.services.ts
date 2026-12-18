import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiSalaryCertificates } from "~/lib/api/salary-certificates.api";
import type { ApiWithSalaryCertificateIdArgs } from "~/lib/api/_employees";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";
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

  issueSelected = async ({
    orgId,
    values: body,
  }: {
    values: Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesBody"];
  } & ApiOrganizationsWritableArgs): Promise<
    Result<Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesResponse"]>
  > => {
    return await tryCatch(
      async () => await ApiSalaryCertificates.create().issueSelected({ orgId, body }),
    );
  };

  getIssueSelectedJobState = async ({
    orgId,
    jobId,
  }: {
    jobId: Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesResponse"]["jobId"];
  } & ApiOrganizationsWritableArgs): Promise<
    Result<Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesJobStateResponse"]>
  > => {
    return await tryCatch(
      async () => await ApiSalaryCertificates.create().getIssueSelectedJobState({ orgId, jobId }),
    );
  };

  generatePdf = async ({
    orgId,
    values: body,
  }: {
    values: Api["SalaryCertificatesPdf"]["Client"]["GeneratePdfSalaryCertificatesBody"];
  } & ApiOrganizationsWritableArgs): Promise<
    Result<Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesResponse"]>
  > => {
    return await tryCatch(
      async () => await ApiSalaryCertificates.create().generatePdf({ orgId, body }),
    );
  };

  getPdfJobState = async ({
    orgId,
    jobId,
  }: {
    jobId: Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesResponse"]["jobId"];
  } & ApiOrganizationsWritableArgs): Promise<
    Result<Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesJobStateResponse"]>
  > => {
    return await tryCatch(
      async () => await ApiSalaryCertificates.create().getPdfJobState({ orgId, jobId }),
    );
  };
}
