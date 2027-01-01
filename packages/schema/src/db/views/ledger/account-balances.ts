import { eq, or, sql, sum } from "drizzle-orm";
import { AccountType } from "../../constants/accounts";
import { AccountAggregatesSchema, AccountsSchema, LedgerSchema } from "../../schemas";
import { userBelongsToOrg } from "../../schemas/_policies";
import { castCurrencyValue } from "../../_sql";

const totalDebit = sum(AccountAggregatesSchema.totalDebit);
const totalCredit = sum(AccountAggregatesSchema.totalCredit);

const accountClosure = sql`(
  WITH RECURSIVE account_closure AS (
    -- Base case: The account maps to itself
    SELECT
      ${AccountsSchema.id} AS ancestor_id,
      ${AccountsSchema.parentId} AS parent_id
    FROM ${AccountsSchema}
    WHERE ${AccountsSchema.id} = ${AccountAggregatesSchema.accountId}

    UNION ALL

    -- Recursive step: Step up the tree using parent_id
    SELECT
      curr.id AS ancestor_id,
      curr.parent_id
    FROM account_closure child
    JOIN ${AccountsSchema} curr ON curr.id = child.parent_id
  )
  SELECT ancestor_id FROM account_closure
) AS account_closure`;

export const AccountBalancesView = LedgerSchema.view("account_balances")
  .with({ securityBarrier: true })
  .as((qb) =>
    qb
      .select({
        organizationId: AccountAggregatesSchema.organizationId,
        periodId: AccountAggregatesSchema.periodId,
        accountId: AccountsSchema.id.as("account_id"),
        parentId: AccountsSchema.parentId,
        code: AccountsSchema.code,
        name: AccountsSchema.name,
        type: AccountsSchema.type,
        totalDebit: castCurrencyValue(totalDebit).as("total_debit"),
        totalCredit: castCurrencyValue(totalCredit).as("total_credit"),
        balance: castCurrencyValue(sql`
          CASE
            WHEN ${AccountsSchema.type} = ${AccountType.ASSET} OR ${AccountsSchema.type} = ${AccountType.EXPENSE}
            THEN ${totalDebit} - ${totalCredit}
            ELSE ${totalCredit} - ${totalDebit}
          END
        `).as("balance"),
      })
      .from(AccountAggregatesSchema)
      .crossJoinLateral(accountClosure)
      .innerJoin(AccountsSchema, eq(AccountsSchema.id, sql`account_closure.ancestor_id`))
      .where(userBelongsToOrg({ organizationId: AccountAggregatesSchema.organizationId }))
      .groupBy(
        AccountAggregatesSchema.organizationId,
        AccountAggregatesSchema.periodId,
        AccountsSchema.id,
      )
      .having(or(sql`${totalDebit} != 0`, sql`${totalCredit} != 0`))
      .orderBy(AccountsSchema.code),
  );
