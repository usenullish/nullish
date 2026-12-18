import { getOrganization } from "@usenullish/nullish-queries";
import type { DbUserContextArgs } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { PdfSalaryCertificatesOutput, StoragePath } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Services } from "@usenullish/nullish-schema/services";
import type { Storage } from "@usenullish/nullish-storage";
import { join } from "node:path";
import { ServiceContext } from "../../_service/service";

type Organization = Records["Core"]["Organizations"]["Select"];

export type StorageSalaryCertificatesPrintServiceArgs = DbUserContextArgs & {
  organizationId: Organization["id"];
  storage: Storage;
};

export class StorageSalaryCertificatesPrintService extends ServiceContext {
  readonly #organizationId: Organization["id"];
  readonly #storage: Storage;

  private constructor({
    organizationId,
    storage,
    ...rest
  }: StorageSalaryCertificatesPrintServiceArgs) {
    super(rest);

    this.#organizationId = organizationId;
    this.#storage = storage;
  }

  static create(
    args: StorageSalaryCertificatesPrintServiceArgs,
  ): StorageSalaryCertificatesPrintService {
    return new this(args);
  }

  stream({
    documentId,
    output,
  }: Services["Payroll"]["StreamSalaryCertificates"]["Args"]): Promise<
    Result<Services["Payroll"]["StreamSalaryCertificates"]["Result"]>
  > {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        // 1. Ensure the user has privileges to access the organization
        const organization = await getOrganization({ tx, id: this.#organizationId });

        // 2. Retrieve the document
        const extension = output === PdfSalaryCertificatesOutput.Joined ? "pdf" : "tar.gz";

        return await this.#storage.get({
          key: join(StoragePath.SalaryCertificates, organization.id, `${documentId}.${extension}`),
        });
      });
    });
  }
}
