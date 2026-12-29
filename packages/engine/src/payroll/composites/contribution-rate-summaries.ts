import { type Result, tryCatch } from "@usenullish/nullish-common";
import { DbUserContext } from "@usenullish/nullish-db";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListResult, DbListWithCountArgs } from "../../store";
import { parseCount, parseQueryArgs } from "../../_query/helpers";
import {
  countContributionRateSummaries,
  listContributionRateSummaries,
} from "../_helpers/contribution-rate-summaries";

type ContributionRateSummary = Composites["ContributionRateSummaries"]["Select"];
type FilterContributionRateSummaries = Composites["ContributionRateSummaries"]["Filter"];

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionContributionRateSummaries extends DbUserContext {
  readonly #organizationId: SelectOrganizations["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(
      getColumns(
        DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema,
      ),
    ) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super(args);

    this.#organizationId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionContributionRateSummaries {
    return new this(args);
  }

  list({
    pagination,
    sort,
    filters,
    count,
  }: DbListWithCountArgs<string, FilterContributionRateSummaries>): Promise<
    Result<DbListResult<ContributionRateSummary>>
  > {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema,
        pKey: DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema.id,
      });

      const { mode: countMode } = parseCount(count);

      const args = { organizationId: this.#organizationId, filters };

      return await this._withAuth<DbListResult<ContributionRateSummary>>(async (tx) => {
        const data = await listContributionRateSummaries({ tx, ...args, ...queryArgs });

        if (countMode !== "exact") {
          return { data };
        }

        const total = await countContributionRateSummaries({ tx, ...args });

        return { data, pagination: { total } };
      });
    });
  }
}
