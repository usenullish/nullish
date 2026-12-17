import { DbUserContext } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { PostgresDbInstance } from "@usenullish/nullish-schema/db";
import type { Jobs } from "@usenullish/nullish-schema/jobs";
import { issueSalaryCertificates } from "./_helpers/salary-certificates";

type Payload = Jobs["IssueSalaryCertificates"]["Payload"];

export class IssueSalaryCertificatesWorker extends DbUserContext {
  readonly #payload: Payload;

  private constructor({ db, payload }: { db: PostgresDbInstance; payload: Payload }) {
    super({ db, userId: payload.userId });

    this.#payload = payload;
  }

  static create(args: { db: PostgresDbInstance; payload: Payload }): IssueSalaryCertificatesWorker {
    return new this(args);
  }

  issue(): Promise<Result<void>> {
    return tryCatch(async () => {
      const { organizationId, year, salaryCertificateIds } = this.#payload;

      await this._withAuth(async (tx) => {
        const certificates = await issueSalaryCertificates({
          tx,
          organizationId,
          year,
          salaryCertificateIds,
        });

        if (certificates.length !== salaryCertificateIds.length) {
          throw new Error(`Some salary certificates are not drafts of ${year} of the organization`);
        }
      });
    });
  }
}
