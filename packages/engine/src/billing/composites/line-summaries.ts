import { DbUserContext, type Tx } from "@usenullish/nullish-db";
import { isNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import { DbSchema, QUERY_MAX_PAGINATION, queryArgsSchema } from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { asc, getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListArgs, DbListResult } from "../../store";
import { parseQueryArgs } from "../../_query/helpers";
import { listLinesWithFilters } from "../_helpers/lines";
import { computeLineAmount } from "../_helpers/invoice-amounts";

type Line = Records["Billing"]["Lines"]["Select"];
type LineSummary = Composites["LineSummaries"]["Select"];
type FilterLineSummaries = Composites["LineSummaries"]["Filter"];

type SelectInvoices = Records["Billing"]["Invoices"]["Select"];

export class DbCollectionLineSummaries extends DbUserContext {
  readonly #invoiceId: SelectInvoices["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Billing.Invoices.LinesSchema)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectInvoices["id"]>) {
    super(args);

    this.#invoiceId = args.foreignKeyId;
  }

  static create(args: DbCollectionStoreInitArgs<SelectInvoices["id"]>): DbCollectionLineSummaries {
    return new this(args);
  }

  list({
    filters,
    pagination,
    sort,
  }: DbListArgs<string, FilterLineSummaries>): Promise<Result<DbListResult<LineSummary>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Billing.Invoices.LinesSchema,
        pKey: DbSchema.Billing.Invoices.LinesSchema.id,
      });

      const parsedFilters = isNullish(filters)
        ? undefined
        : CompositesSchema.LineSummariesSchema.FilterLineSummariesSchema.parse(filters);

      return await this._withAuth<DbListResult<LineSummary>>(async (tx) => {
        const lines = await listLinesWithFilters({
          tx,
          invoiceId: this.#invoiceId,
          filters: parsedFilters,
          ...queryArgs,
        });

        return { data: lines.map(this.#toLineSummary) };
      });
    });
  }

  listAll(): Promise<Result<LineSummary[]>> {
    return tryCatch(async () => {
      return await this._withAuth<LineSummary[]>(async (tx) => {
        const lines = await this.#listAllFrom({ tx });

        return lines.map(this.#toLineSummary);
      });
    });
  }

  #toLineSummary = (line: Line): LineSummary =>
    CompositesSchema.LineSummariesSchema.SelectLineSummariesSchema.parse({
      ...line,
      amount: computeLineAmount({ line }),
    });

  async #listAllFrom({
    tx,
    offset = 0,
    rows = [],
  }: {
    tx: Tx;
    offset?: number;
    rows?: Line[];
  }): Promise<Line[]> {
    const page = await listLinesWithFilters({
      tx,
      invoiceId: this.#invoiceId,
      filters: undefined,
      orderBy: [asc(DbSchema.Billing.Invoices.LinesSchema.createdAt)],
      pagination: { limit: QUERY_MAX_PAGINATION, offset },
    });

    const all = [...rows, ...page];

    if (page.length < QUERY_MAX_PAGINATION) {
      return all;
    }

    return await this.#listAllFrom({ tx, offset: offset + QUERY_MAX_PAGINATION, rows: all });
  }
}
