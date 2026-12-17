import { type Result, tryCatch } from "@usenullish/nullish-common";
import { DbUserContext, selectMany } from "@usenullish/nullish-db";
import { DbView } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Views, ViewsSchema } from "@usenullish/nullish-schema/views";
import { eq } from "drizzle-orm";
import type { DbCollectionStoreInitArgs } from "../../store";

type SalaryCertificateBox = Views["Payroll"]["SalaryCertificateBoxes"]["Select"];
type SalaryCertificate = Records["Payroll"]["SalaryCertificates"]["Select"];

const view = DbView.Payroll.SalaryCertificateBoxes.SalaryCertificateBoxesView;

export class DbCollectionSalaryCertificateBoxes extends DbUserContext {
  readonly #salaryCertificateId: SalaryCertificate["id"];

  private constructor(args: DbCollectionStoreInitArgs<SalaryCertificate["id"]>) {
    super(args);

    this.#salaryCertificateId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SalaryCertificate["id"]>,
  ): DbCollectionSalaryCertificateBoxes {
    return new this(args);
  }

  listAll(): Promise<Result<SalaryCertificateBox[]>> {
    return tryCatch(
      async () =>
        await this._withAuth(
          async (tx) =>
            await selectMany({
              tx,
              table: view,
              schema:
                ViewsSchema.Payroll.SalaryCertificateBoxesView.SelectSalaryCertificateBoxesView,
              where: eq(view.salaryCertificateId, this.#salaryCertificateId),
            }),
        ),
    );
  }
}
