import { LedgerSchema } from "../../schemas";
import { and, inArray, sql } from "drizzle-orm";
import { BALANCE_SHEET_ACCOUNT_TYPES } from "../../constants/accounts";
import { AccountBalancesView } from "./account-balances";

// = Bilan
export const BalanceSheetView = LedgerSchema.view("balance_sheet")
  .with({ securityBarrier: true })
  .as((qb) =>
    qb
      .select()
      .from(AccountBalancesView)
      .where(
        and(
          inArray(AccountBalancesView.type, BALANCE_SHEET_ACCOUNT_TYPES),
          sql`${AccountBalancesView.balance} != 0`,
        ),
      )
      .orderBy(AccountBalancesView.code),
  );
