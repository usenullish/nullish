import { DbUserContext } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Composites } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListResult, DbListWithCountArgs } from "../../store";
import { parseCount, parseQueryArgs } from "../../_query/helpers";
import { countVatMethodSummaries, listVatMethodSummaries } from "../_helpers/vat-method-summaries";

type VatMethodSummary = Composites["VatMethodSummaries"]["Select"];

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionVatMethodSummaries extends DbUserContext {
  readonly #organizationId: SelectOrganizations["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Ledger.Periods.PeriodsSchema)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super(args);

    this.#organizationId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionVatMethodSummaries {
    return new this(args);
  }

  list({
    pagination,
    sort,
    count,
  }: DbListWithCountArgs<string>): Promise<Result<DbListResult<VatMethodSummary>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Ledger.Periods.PeriodsSchema,
        pKey: DbSchema.Core.Vat.VatMethodsSchema.id,
      });

      const { mode: countMode } = parseCount(count);

      return await this._withAuth<DbListResult<VatMethodSummary>>(async (tx) => {
        const data = await listVatMethodSummaries({
          tx,
          organizationId: this.#organizationId,
          ...queryArgs,
        });

        if (countMode !== "exact") {
          return { data };
        }

        const total = await countVatMethodSummaries({ tx, organizationId: this.#organizationId });

        return { data, pagination: { total } };
      });
    });
  }
}
