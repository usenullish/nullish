import { LedgerSchema } from "../../schemas";
import { and, inArray, sql } from "drizzle-orm";
import { INCOME_STATEMENT_ACCOUNT_TYPES } from "../../constants/accounts";
import { AccountBalancesView } from "./account-balances";

// Pertes et Profits - Profit & Loss
export const IncomeStatementView = LedgerSchema.view("income_statement")
  .with({ securityBarrier: true })
  .as((qb) =>
    qb
      .select()
      .from(AccountBalancesView)
      .where(
        and(
          inArray(AccountBalancesView.type, INCOME_STATEMENT_ACCOUNT_TYPES),
          sql`${AccountBalancesView.balance} != 0`,
        ),
      )
      .orderBy(AccountBalancesView.code),
  );
