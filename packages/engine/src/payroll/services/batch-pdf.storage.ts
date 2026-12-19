import type { DbUserContextArgs } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { PdfOutput, StoragePath } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Services } from "@usenullish/nullish-schema/services";
import type { Storage } from "@usenullish/nullish-storage";
import { join } from "node:path";
import { ServiceContext } from "../../_service/service";
import { getBatch } from "../_helpers/batches";

type Batch = Records["Payroll"]["Batches"]["Select"];

export type StorageBatchPdfServiceArgs = DbUserContextArgs & {
  batchId: Batch["id"];
  storage: Storage;
};

export class StorageBatchPdfService extends ServiceContext {
  readonly #batchId: Batch["id"];
  readonly #storage: Storage;

  private constructor({ batchId, storage, ...rest }: StorageBatchPdfServiceArgs) {
    super(rest);

    this.#batchId = batchId;
    this.#storage = storage;
  }

  static create(args: StorageBatchPdfServiceArgs): StorageBatchPdfService {
    return new this(args);
  }

  stream({
    documentId,
    output,
  }: Services["Payroll"]["PdfPayslipsStream"]["Args"]): Promise<
    Result<Services["Payroll"]["PdfPayslipsStream"]["Result"]>
  > {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        // 1. Ensure the user has access to the batch
        const batch = await getBatch({ tx, id: this.#batchId });

        // 2. Retrieve the document
        const extension = output === PdfOutput.Joined ? "pdf" : "tar.gz";

        return await this.#storage.get({
          key: join(StoragePath.Payslips, batch.id, `${documentId}.${extension}`),
        });
      });
    });
  }
}
