import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";
import type { ApiBatchesWritableArgs } from "~/lib/api/_batches";

export class ApiBatches extends AppApi {
  static create(): ApiBatches {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    orgId,
  }: {
    body: Api["Batches"]["Client"]["CreateBatchBody"];
  } & ApiOrganizationsWritableArgs): Promise<Api["Batches"]["Client"]["CreateBatchResponse"]> => {
    const response = await fetch(`${this.apiUrl}/organizations/${orgId}/payroll/batches`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.Batches.CreateBatchRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /organizations/${orgId}/payroll/batches`,
      });
    }

    return ApiSchema.Batches.CreateBatchResponseSchema.parse(await response.json());
  };

  draft = async ({
    batchId,
    body,
  }: {
    body: Api["BatchesDrafts"]["Client"]["DraftPayslipsBody"];
  } & ApiBatchesWritableArgs): Promise<Api["BatchesDrafts"]["Client"]["DraftPayslipsResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/batches/${batchId}/drafts`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.BatchesDrafts.DraftPayslipsRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/batches/${batchId}/drafts`,
      });
    }

    return ApiSchema.BatchesDrafts.DraftPayslipsResponseSchema.parse(await response.json());
  };

  addMissing = async ({
    batchId,
    body,
  }: {
    body: Api["BatchesDrafts"]["Client"]["DraftPayslipsBody"];
  } & ApiBatchesWritableArgs): Promise<Api["BatchesDrafts"]["Client"]["DraftPayslipsResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/batches/${batchId}/drafts/missing`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.BatchesDrafts.DraftPayslipsRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/batches/${batchId}/drafts/missing`,
      });
    }

    return ApiSchema.BatchesDrafts.DraftPayslipsResponseSchema.parse(await response.json());
  };

  getDraftJobState = async ({
    batchId,
    jobId,
  }: {
    jobId: Extract<
      Api["BatchesDrafts"]["Client"]["DraftPayslipsResponse"],
      { status: "queued" }
    >["jobId"];
  } & ApiBatchesWritableArgs): Promise<
    Api["BatchesDrafts"]["Client"]["DraftPayslipsJobStateResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/batches/${batchId}/drafts/jobs/${jobId}`, {
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/batches/${batchId}/drafts/jobs/${jobId}`,
      });
    }

    return ApiSchema.BatchesDrafts.DraftPayslipsJobStateResponseSchema.parse(await response.json());
  };

  issue = async ({
    batchId,
  }: ApiBatchesWritableArgs): Promise<Api["BatchesIssue"]["Client"]["IssuePayslipsResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/batches/${batchId}/issue`, {
      method: "POST",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/batches/${batchId}/issue`,
      });
    }

    return ApiSchema.BatchesIssue.IssuePayslipsResponseSchema.parse(await response.json());
  };

  getIssueJobState = async ({
    batchId,
    jobId,
  }: {
    jobId: Api["BatchesIssue"]["Client"]["IssuePayslipsResponse"]["jobId"];
  } & ApiBatchesWritableArgs): Promise<
    Api["BatchesIssue"]["Client"]["IssuePayslipsJobStateResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/batches/${batchId}/issue/jobs/${jobId}`, {
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/batches/${batchId}/issue/jobs/${jobId}`,
      });
    }

    return ApiSchema.BatchesIssue.IssuePayslipsJobStateResponseSchema.parse(await response.json());
  };

  pay = async ({
    batchId,
    body,
  }: {
    body: Api["BatchesPay"]["Client"]["PayPayslipsBody"];
  } & ApiBatchesWritableArgs): Promise<Api["BatchesPay"]["Client"]["PayPayslipsResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/batches/${batchId}/pay`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.BatchesPay.PayPayslipsRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/batches/${batchId}/pay`,
      });
    }

    return ApiSchema.BatchesPay.PayPayslipsResponseSchema.parse(await response.json());
  };

  carryOver = async ({
    batchId,
    body,
  }: {
    body: Api["BatchesCarryOver"]["Client"]["CarryOverPayslipsBody"];
  } & ApiBatchesWritableArgs): Promise<
    Api["BatchesCarryOver"]["Client"]["CarryOverPayslipsResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/batches/${batchId}/carry-over`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.BatchesCarryOver.CarryOverPayslipsRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/batches/${batchId}/carry-over`,
      });
    }

    return ApiSchema.BatchesCarryOver.CarryOverPayslipsResponseSchema.parse(await response.json());
  };

  getPayJobState = async ({
    batchId,
    jobId,
  }: {
    jobId: Api["BatchesPay"]["Client"]["PayPayslipsResponse"]["jobId"];
  } & ApiBatchesWritableArgs): Promise<
    Api["BatchesPay"]["Client"]["PayPayslipsJobStateResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/batches/${batchId}/pay/jobs/${jobId}`, {
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/batches/${batchId}/pay/jobs/${jobId}`,
      });
    }

    return ApiSchema.BatchesPay.PayPayslipsJobStateResponseSchema.parse(await response.json());
  };

  generatePdf = async ({
    batchId,
    body,
  }: {
    body: Api["BatchesPdf"]["Client"]["GeneratePdfPayslipsBody"];
  } & ApiBatchesWritableArgs): Promise<Api["BatchesPdf"]["Client"]["PdfPayslipsResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/batches/${batchId}/pdf/generate`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.BatchesPdf.GeneratePdfPayslipsRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/batches/${batchId}/pdf/generate`,
      });
    }

    return ApiSchema.BatchesPdf.PdfPayslipsResponseSchema.parse(await response.json());
  };

  getPdfJobState = async ({
    batchId,
    jobId,
  }: {
    jobId: Api["BatchesPdf"]["Client"]["PdfPayslipsResponse"]["jobId"];
  } & ApiBatchesWritableArgs): Promise<
    Api["BatchesPdf"]["Client"]["PdfPayslipsJobStateResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/batches/${batchId}/pdf/jobs/${jobId}`, {
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/batches/${batchId}/pdf/jobs/${jobId}`,
      });
    }

    return ApiSchema.BatchesPdf.PdfPayslipsJobStateResponseSchema.parse(await response.json());
  };

  delete = async ({ batchId }: ApiBatchesWritableArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/batches/${batchId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/batches/${batchId}`,
      });
    }
  };
}
