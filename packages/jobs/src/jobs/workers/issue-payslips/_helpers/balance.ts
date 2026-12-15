import { assertNonNullish } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import {
  baseCurrencySql,
  castCurrencyValue,
  convertToBaseCurrency,
  DbSchema,
} from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { eq, sql, sum } from "drizzle-orm";

type JournalEntry = Records["Ledger"]["JournalEntries"]["Select"];
type AccountingSettings = Records["Core"]["AccountingSettings"]["Select"];

const postingsTable = DbSchema.Ledger.Journal.PostingsSchema;
const currenciesTable = DbSchema.Core.Currencies.CurrenciesSchema;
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
      balance: castCurrencyValue(
        sql`COALESCE(${sum(
          convertToBaseCurrency({
            amount: sql`(${postingsTable.debit} - ${postingsTable.credit})`,
            exchangeRate: postingsTable.exchangeRate,
            decimalsShift: baseCurrencySql.decimalsShift(),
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
      baseCurrencySql.table,
      eq(baseCurrencySql.table.code, accountingSettingsTable.baseCurrency),
    )
    .where(eq(postingsTable.journalEntryId, journalEntryId))
    .groupBy(accountingSettingsTable.baseCurrency);

  assertNonNullish(row);

  return row;
};
