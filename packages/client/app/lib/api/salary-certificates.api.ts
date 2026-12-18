import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiWithSalaryCertificateIdArgs } from "~/lib/api/_employees";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";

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

  issueSelected = async ({
    orgId,
    body,
  }: {
    body: Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesBody"];
  } & ApiOrganizationsWritableArgs): Promise<
    Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/payroll/salary-certificates/issue`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema: ApiSchema.SalaryCertificatesIssueJobs.IssueSalaryCertificatesRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /organizations/${orgId}/payroll/salary-certificates/issue`,
      });
    }

    const result = await response.json();

    return ApiSchema.SalaryCertificatesIssueJobs.IssueSalaryCertificatesResponseSchema.parse(
      result,
    );
  };

  getIssueSelectedJobState = async ({
    orgId,
    jobId,
  }: {
    jobId: Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesResponse"]["jobId"];
  } & ApiOrganizationsWritableArgs): Promise<
    Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesJobStateResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/payroll/salary-certificates/issue/jobs/${jobId}`,
      {
        credentials: "include",
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /organizations/${orgId}/payroll/salary-certificates/issue/jobs/${jobId}`,
      });
    }

    const result = await response.json();

    return ApiSchema.SalaryCertificatesIssueJobs.IssueSalaryCertificatesJobStateResponseSchema.parse(
      result,
    );
  };

  generatePdf = async ({
    orgId,
    body,
  }: {
    body: Api["SalaryCertificatesPdf"]["Client"]["GeneratePdfSalaryCertificatesBody"];
  } & ApiOrganizationsWritableArgs): Promise<
    Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/payroll/salary-certificates/pdf/generate`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema: ApiSchema.SalaryCertificatesPdf.GeneratePdfSalaryCertificatesRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /organizations/${orgId}/payroll/salary-certificates/pdf/generate`,
      });
    }

    const result = await response.json();

    return ApiSchema.SalaryCertificatesPdf.PdfSalaryCertificatesResponseSchema.parse(result);
  };

  getPdfJobState = async ({
    orgId,
    jobId,
  }: {
    jobId: Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesResponse"]["jobId"];
  } & ApiOrganizationsWritableArgs): Promise<
    Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesJobStateResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/payroll/salary-certificates/pdf/jobs/${jobId}`,
      {
        credentials: "include",
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /organizations/${orgId}/payroll/salary-certificates/pdf/jobs/${jobId}`,
      });
    }

    const result = await response.json();

    return ApiSchema.SalaryCertificatesPdf.PdfSalaryCertificatesJobStateResponseSchema.parse(
      result,
    );
  };
}
