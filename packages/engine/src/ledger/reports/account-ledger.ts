import { DbUserContext, type DbUserContextArgs } from "@usenullish/nullish-db";
import { isNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import { queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Reports, ReportsSchema } from "@usenullish/nullish-schema/reports";
import type { DbListWithCountArgs } from "../../store";
import { parseCount } from "../../_query/helpers";
import {
  countAccountLedger,
  listAccountLedger,
  totalAccountLedger,
} from "../_helpers/account-ledger";

type OrganizationId = Records["Core"]["Organizations"]["Select"]["id"];
type AccountLedgerSortField = Reports["Ledger"]["AccountLedger"]["SortField"];

export type AccountLedgerReportArgs = DbUserContextArgs & {
  organizationId: OrganizationId;
};

export class AccountLedgerReport extends DbUserContext {
  readonly #organizationId: OrganizationId;
  readonly #queryArgsSchema = queryArgsSchema(
    ReportsSchema.LedgerSchema.AccountLedgerSortFieldSchema.options as [
      AccountLedgerSortField,
      ...AccountLedgerSortField[],
    ],
  );

  private constructor({ organizationId, ...rest }: AccountLedgerReportArgs) {
    super(rest);

    this.#organizationId = organizationId;
  }

  static create(args: AccountLedgerReportArgs): AccountLedgerReport {
    return new this(args);
  }

  list({
    filters,
    pagination,
    sort,
    count,
    periodId,
    accountId,
  }: Reports["Ledger"]["AccountLedger"]["Args"] &
    DbListWithCountArgs<string, Reports["Ledger"]["AccountLedger"]["Filter"]>): Promise<
    Result<Reports["Ledger"]["AccountLedger"]["Report"]>
  > {
    return tryCatch(async () => {
      const ledgerArgs = ReportsSchema.LedgerSchema.AccountLedgerArgsSchema.parse({
        periodId,
        accountId,
      });

      const queryArgs = this.#queryArgsSchema.parse({ pagination, sort });

      const parsedFilters = isNullish(filters)
        ? undefined
        : ReportsSchema.LedgerSchema.FilterAccountLedgerSchema.parse(filters);

      const { mode: countMode } = parseCount(count);

      const args = {
        organizationId: this.#organizationId,
        ...ledgerArgs,
        filters: parsedFilters,
      };

      return await this._withAuth(async (tx) => {
        const postings = await listAccountLedger({ tx, ...args, ...queryArgs });

        const totals = await totalAccountLedger({ tx, ...args });

        if (countMode !== "exact") {
          return { postings, totals };
        }

        const total = await countAccountLedger({ tx, ...args });

        return { postings, totals, pagination: { total } };
      });
    });
  }
}
