import { DbUserContext, type Tx } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { QUERY_MAX_PAGINATION } from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import type { DbCollectionStoreInitArgs } from "../../store";
import { listLines } from "../_helpers/lines";
import { computeLineAmount } from "../_helpers/invoice-amounts";

type Line = Records["Billing"]["Lines"]["Select"];
type LineSummary = Composites["LineSummaries"]["Select"];

type SelectInvoices = Records["Billing"]["Invoices"]["Select"];

export class DbCollectionLineSummaries extends DbUserContext {
  readonly #invoiceId: SelectInvoices["id"];

  private constructor(args: DbCollectionStoreInitArgs<SelectInvoices["id"]>) {
    super(args);

    this.#invoiceId = args.foreignKeyId;
  }

  static create(args: DbCollectionStoreInitArgs<SelectInvoices["id"]>): DbCollectionLineSummaries {
    return new this(args);
  }

  listAll(): Promise<Result<LineSummary[]>> {
    return tryCatch(async () => {
      return await this._withAuth<LineSummary[]>(async (tx) => {
        const lines = await this.#listAllFrom({ tx });

        return lines.map((line) =>
          CompositesSchema.LineSummariesSchema.SelectLineSummariesSchema.parse({
            ...line,
            amount: computeLineAmount({ line }),
          }),
        );
      });
    });
  }

  async #listAllFrom({
    tx,
    offset = 0,
    rows = [],
  }: {
    tx: Tx;
    offset?: number;
    rows?: Line[];
  }): Promise<Line[]> {
    const page = await listLines({
      tx,
      invoiceId: this.#invoiceId,
      pagination: { limit: QUERY_MAX_PAGINATION, offset },
    });

    const all = [...rows, ...page];

    if (page.length < QUERY_MAX_PAGINATION) {
      return all;
    }

    return await this.#listAllFrom({ tx, offset: offset + QUERY_MAX_PAGINATION, rows: all });
  }
}
