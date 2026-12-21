import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiBatchesSsr } from "~/lib/api/batches.ssr.api";
import { ApiBatches } from "~/lib/api/batches.api";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiBatchesWritableArgs } from "~/lib/api/_batches";
import { Service } from "./_services";

export class BatchesService extends Service {
  private constructor() {
    super();
  }

  static create(): BatchesService {
    return new this();
  }

  listAll = async ({
    cookie,
    orgId,
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs): Promise<
    Result<Api["Batches"]["Client"]["GetBatchesResponse"]>
  > => {
    return await tryCatch(async () => {
      const api = ApiBatchesSsr.create({ cookie });

      const batches = await this._listAll({
        listFn: async (query) => {
          const { data: batches } = await api.list({ orgId, query });
          return batches;
        },
      });

      return { data: batches };
    });
  };

  submit = async ({
    batch,
    organizationId,
  }: {
    batch: Api["Batches"]["Client"]["CreateBatchBody"];
    organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  }): Promise<Result<Api["Batches"]["Client"]["CreateBatchResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiBatches.create().submit({ body: batch, orgId: organizationId });
    });
  };

  draft = async ({
    batchId,
    exchangeRates,
  }: Api["BatchesDrafts"]["Client"]["DraftPayslipsBody"] & ApiBatchesWritableArgs): Promise<
    Result<Api["BatchesDrafts"]["Client"]["DraftPayslipsResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatches.create().draft({ batchId, body: { exchangeRates } });
    });
  };

  addMissing = async ({
    batchId,
    exchangeRates,
  }: Api["BatchesDrafts"]["Client"]["DraftPayslipsBody"] & ApiBatchesWritableArgs): Promise<
    Result<Api["BatchesDrafts"]["Client"]["DraftPayslipsResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatches.create().addMissing({ batchId, body: { exchangeRates } });
    });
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
    Result<Api["BatchesDrafts"]["Client"]["DraftPayslipsJobStateResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatches.create().getDraftJobState({ batchId, jobId });
    });
  };

  issue = async ({
    batchId,
  }: ApiBatchesWritableArgs): Promise<
    Result<Api["BatchesIssue"]["Client"]["IssuePayslipsResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatches.create().issue({ batchId });
    });
  };

  getIssueJobState = async ({
    batchId,
    jobId,
  }: {
    jobId: Api["BatchesIssue"]["Client"]["IssuePayslipsResponse"]["jobId"];
  } & ApiBatchesWritableArgs): Promise<
    Result<Api["BatchesIssue"]["Client"]["IssuePayslipsJobStateResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatches.create().getIssueJobState({ batchId, jobId });
    });
  };

  pay = async ({
    batchId,
    payment: body,
  }: {
    payment: Api["BatchesPay"]["Client"]["PayPayslipsBody"];
  } & ApiBatchesWritableArgs): Promise<
    Result<Api["BatchesPay"]["Client"]["PayPayslipsResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatches.create().pay({ batchId, body });
    });
  };

  carryOver = async ({
    batchId,
    carryOver: body,
  }: {
    carryOver: Api["BatchesCarryOver"]["Client"]["CarryOverPayslipsBody"];
  } & ApiBatchesWritableArgs): Promise<
    Result<Api["BatchesCarryOver"]["Client"]["CarryOverPayslipsResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatches.create().carryOver({ batchId, body });
    });
  };

  getPayJobState = async ({
    batchId,
    jobId,
  }: {
    jobId: Api["BatchesPay"]["Client"]["PayPayslipsResponse"]["jobId"];
  } & ApiBatchesWritableArgs): Promise<
    Result<Api["BatchesPay"]["Client"]["PayPayslipsJobStateResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatches.create().getPayJobState({ batchId, jobId });
    });
  };

  generatePdf = async ({
    batchId,
    values: body,
  }: {
    values: Api["BatchesPdf"]["Client"]["GeneratePdfPayslipsBody"];
  } & ApiBatchesWritableArgs): Promise<
    Result<Api["BatchesPdf"]["Client"]["PdfPayslipsResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatches.create().generatePdf({ batchId, body });
    });
  };

  getPdfJobState = async ({
    batchId,
    jobId,
  }: {
    jobId: Api["BatchesPdf"]["Client"]["PdfPayslipsResponse"]["jobId"];
  } & ApiBatchesWritableArgs): Promise<
    Result<Api["BatchesPdf"]["Client"]["PdfPayslipsJobStateResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiBatches.create().getPdfJobState({ batchId, jobId });
    });
  };

  delete = async ({ batchId }: ApiBatchesWritableArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiBatches.create().delete({ batchId });
    });
  };
}
