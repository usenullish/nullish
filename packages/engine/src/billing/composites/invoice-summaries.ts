import { DbUserContext } from "@usenullish/nullish-db";
import {
  isArrayAtLeastOne,
  isNullish,
  type Option,
  type Result,
  tryCatch,
} from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type {
  DbCollectionStoreInitArgs,
  DbListResult,
  DbListWithCountArgs,
  DbStoreInitArgs,
} from "../../store";
import { loadInvoiceSummaries } from "../_helpers/invoice-summaries";
import { countInvoices, findInvoiceById, listInvoices } from "../_helpers/invoices";
import { parseCount, parseQueryArgs } from "../../_query/helpers";

type Invoice = Records["Billing"]["Invoices"]["Select"];
type InvoiceSummary = Composites["InvoiceSummaries"]["Select"];
type FilterInvoiceSummaries = Composites["InvoiceSummaries"]["Filter"];

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbInvoiceSummaries extends DbUserContext {
  private constructor(args: DbStoreInitArgs) {
    super(args);
  }

  static create(args: DbStoreInitArgs): DbInvoiceSummaries {
    return new this(args);
  }

  find({ pKey: id }: { pKey: Invoice["id"] }): Promise<Result<Option<InvoiceSummary>>> {
    return tryCatch(async () => {
      return await this._withAuth<Option<InvoiceSummary>>(async (tx) => {
        const invoice = await findInvoiceById({ tx, id });

        if (isNullish(invoice)) {
          return undefined;
        }

        const [summary] = await loadInvoiceSummaries({
          tx,
          organizationId: invoice.organizationId,
          invoices: [invoice],
        });

        return summary;
      });
    });
  }
}

export class DbCollectionInvoiceSummaries extends DbUserContext {
  readonly #organizationId: SelectOrganizations["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Billing.Invoices.InvoicesSchema)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super(args);

    this.#organizationId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionInvoiceSummaries {
    return new this(args);
  }

  list({
    filters,
    pagination,
    sort,
    count,
  }: DbListWithCountArgs<string, FilterInvoiceSummaries>): Promise<
    Result<DbListResult<InvoiceSummary>>
  > {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Billing.Invoices.InvoicesSchema,
        pKey: DbSchema.Billing.Invoices.InvoicesSchema.id,
      });

      const parsedFilters = isNullish(filters)
        ? undefined
        : CompositesSchema.InvoiceSummariesSchema.FilterInvoiceSummariesSchema.parse(filters);

      const { mode: countMode } = parseCount(count);

      const args = { organizationId: this.#organizationId, filters: parsedFilters };

      return await this._withAuth<DbListResult<InvoiceSummary>>(async (tx) => {
        const invoices = await listInvoices({ tx, ...args, ...queryArgs });

        const data = isArrayAtLeastOne(invoices)
          ? await loadInvoiceSummaries({
              tx,
              organizationId: this.#organizationId,
              invoices,
            })
          : [];

        if (countMode !== "exact") {
          return { data };
        }

        const total = await countInvoices({ tx, ...args });

        return { data, pagination: { total } };
      });
    });
  }
}
