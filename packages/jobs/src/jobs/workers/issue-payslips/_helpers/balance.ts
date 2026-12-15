import { assertNonNullish } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import { castCurrencyValue, convertToBaseCurrency, DbSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { eq, sql, sum } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

type JournalEntry = Records["Ledger"]["JournalEntries"]["Select"];
type AccountingSettings = Records["Core"]["AccountingSettings"]["Select"];

const postingsTable = DbSchema.Ledger.Journal.PostingsSchema;
const currenciesTable = DbSchema.Core.Currencies.CurrenciesSchema;
const baseCurrenciesTable = alias(DbSchema.Core.Currencies.CurrenciesSchema, "base_currencies");
const accountingSettingsTable = DbSchema.Core.Accounting.AccountingSettingsSchema;

export const getJournalBalanceInBaseCurrency = async ({
  tx,
  journalEntryId,
}: {
  tx: Tx;
  journalEntryId: JournalEntry["id"];
}): Promise<{ balance: bigint; baseCurrency: AccountingSettings["baseCurrency"] }> => {
  const [row] = await tx
    .select({
      baseCurrency: accountingSettingsTable.baseCurrency,
      // TODO: same inline call repeated
      // - engine/src/ledger/_helpers/period-balances.ts:24
      // - engine/src/ledger/_helpers/account-ledger.ts:47
      // - engine/src/core/_helpers/vat-declaration.ts:48
      // - engine/src/payroll/_helpers/batch-summaries.ts:20
      balance: castCurrencyValue(
        sql`COALESCE(${sum(
          convertToBaseCurrency({
            amount: sql`(${postingsTable.debit} - ${postingsTable.credit})`,
            exchangeRate: postingsTable.exchangeRate,
            decimalsShift: sql`${baseCurrenciesTable.decimals} - ${currenciesTable.decimals}`,
          }),
        )}, 0)`,
      ),
    })
    .from(postingsTable)
    .innerJoin(currenciesTable, eq(currenciesTable.code, postingsTable.currency))
    .innerJoin(
      accountingSettingsTable,
      eq(accountingSettingsTable.organizationId, postingsTable.organizationId),
    )
    .innerJoin(
      baseCurrenciesTable,
      eq(baseCurrenciesTable.code, accountingSettingsTable.baseCurrency),
    )
    .where(eq(postingsTable.journalEntryId, journalEntryId))
    .groupBy(accountingSettingsTable.baseCurrency);

  assertNonNullish(row);

  return row;
};
