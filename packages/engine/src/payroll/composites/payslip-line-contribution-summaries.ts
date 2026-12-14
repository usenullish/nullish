import { DbUserContext } from "@usenullish/nullish-db";
import { isNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import { queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import type { DbCollectionStoreInitArgs, DbListResult, DbListWithCountArgs } from "../../store";
import { parseCount } from "../../_query/helpers";
import {
  countPayslipLineContributionSummaries,
  listPayslipLineContributionSummaries,
  payslipLineContributionSummariesSortFields,
} from "../_helpers/payslip-line-contribution-summaries";

type PayslipLineContributionSummary = Composites["PayslipLineContributionSummaries"]["Select"];
type FilterPayslipLineContributionSummaries =
  Composites["PayslipLineContributionSummaries"]["Filter"];

type SelectPayslips = Records["Payroll"]["Payslips"]["Select"];

type Field = keyof typeof payslipLineContributionSummariesSortFields;

export class DbCollectionPayslipLineContributionSummaries extends DbUserContext {
  readonly #payslipId: SelectPayslips["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(payslipLineContributionSummariesSortFields) as [Field, ...Field[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectPayslips["id"]>) {
    super(args);

    this.#payslipId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectPayslips["id"]>,
  ): DbCollectionPayslipLineContributionSummaries {
    return new this(args);
  }

  list({
    pagination,
    sort,
    count,
    filters,
  }: DbListWithCountArgs<string, FilterPayslipLineContributionSummaries>): Promise<
    Result<DbListResult<PayslipLineContributionSummary>>
  > {
    return tryCatch(async () => {
      const queryArgs = this.#queryArgsSchema.parse({ pagination, sort });

      const parsedFilters = isNullish(filters)
        ? undefined
        : CompositesSchema.PayslipLineContributionSummariesSchema.FilterPayslipLineContributionSummariesSchema.parse(
            filters,
          );

      const { mode: countMode } = parseCount(count);

      const args = { payslipId: this.#payslipId, filters: parsedFilters };

      return await this._withAuth(async (tx) => {
        const data = await listPayslipLineContributionSummaries({ tx, ...args, ...queryArgs });

        if (countMode !== "exact") {
          return { data };
        }

        const total = await countPayslipLineContributionSummaries({ tx, ...args });

        return { data, pagination: { total } };
      });
    });
  }
}
