import { and, eq, getColumns } from "drizzle-orm";
import { countMany, DbUserContext, selectMany } from "@usenullish/nullish-db";
import { nonNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import { DbView, queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Views, ViewsSchema } from "@usenullish/nullish-schema/views";
import type { DbCollectionStoreInitArgs, DbListWithCountArgs, DbListResult } from "../../store";
import { parseCount, parseFilters, parseQueryArgs } from "../../_query/helpers";

type PayslipLineContribution = Views["Payroll"]["PayslipLinesContributions"]["Select"];
type FilterPayslipLinesContributions = Views["Payroll"]["PayslipLinesContributions"]["Filter"];

type SelectPayslips = Records["Payroll"]["Payslips"]["Select"];

const view = DbView.Payroll.PayslipLinesContributions.PayslipLinesContributionsView;

export class DbCollectionPayslipLinesContributions extends DbUserContext {
  readonly #payslipId: SelectPayslips["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(view)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectPayslips["id"]>) {
    super(args);

    this.#payslipId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectPayslips["id"]>,
  ): DbCollectionPayslipLinesContributions {
    return new this(args);
  }

  list({
    pagination,
    sort,
    count,
    filters,
  }: DbListWithCountArgs<string, FilterPayslipLinesContributions>): Promise<
    Result<DbListResult<PayslipLineContribution>>
  > {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: view,
        pKey: view.id,
      });

      const { where: filtersWhere } = parseFilters({
        values: filters,
        schema:
          ViewsSchema.Payroll.PayslipLinesContributionsView.FilterPayslipLinesContributionsView,
        where: ({ type }) => and(nonNullish(type) ? eq(view.type, type) : undefined),
      });

      const { mode: countMode } = parseCount(count);

      const where = and(eq(view.payslipId, this.#payslipId), filtersWhere);

      return await this._withAuth(async (tx) => {
        const data = await selectMany({
          tx,
          table: view,
          schema:
            ViewsSchema.Payroll.PayslipLinesContributionsView.SelectPayslipLinesContributionsView,
          where,
          ...queryArgs,
        });

        if (countMode !== "exact") {
          return { data };
        }

        const total = await countMany({ tx, table: view, where });

        return { data, pagination: { total } };
      });
    });
  }
}
