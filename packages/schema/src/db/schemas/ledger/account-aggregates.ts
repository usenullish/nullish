import * as pg from "drizzle-orm/pg-core";
import { LedgerSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import { organizationReadonlyPolicies } from "../_policies";
import { currencyValue } from "../_currency";
import { accountIdCascadeReference } from "./accounts";
import { periodIdCascadeReference } from "./periods";

/**
 * The totals of an account per period, in the base currency, computed by triggers and never written
 * by the users. Only the accounts with postings have some, not their parents.
 */
export const AccountAggregatesSchema = LedgerSchema.table(
  "account_aggregates",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    accountId: accountIdCascadeReference(),
    periodId: periodIdCascadeReference(),
    totalDebit: currencyValue().notNull().default(0n),
    totalCredit: currencyValue().notNull().default(0n),
  },
  (table) => [
    ...organizationReadonlyPolicies({
      organizationId: table.organizationId,
      tableName: "account_aggregates",
    }),
    pg.unique("account_aggregates_account_period_uq").on(table.accountId, table.periodId),
    pg.index("account_aggregates_org_period_idx").on(table.organizationId, table.periodId),
  ],
);
