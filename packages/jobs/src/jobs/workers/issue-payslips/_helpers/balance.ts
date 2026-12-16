import { baseCurrencySql } from "@usenullish/nullish-queries";
import { assertNonNullish } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import { castCurrencyValue, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq, sql } from "drizzle-orm";
import * as z from "zod";

type JournalEntry = Records["Ledger"]["JournalEntries"]["Select"];

const postingsTable = DbSchema.Ledger.Journal.PostingsSchema;
const currenciesTable = DbSchema.Core.Currencies.CurrenciesSchema;
const accountingSettingsTable = DbSchema.Core.Accounting.AccountingSettingsSchema;

const JournalBalanceSchema = z.strictObject({
  baseCurrency:
    RecordsSchema.Core.AccountingSchema.SelectAccountingSettingsSchema.shape.baseCurrency,
  balance: RecordsSchema.Ledger.PostingsSchema.SelectPostingsSchema.shape.debit,
});

type JournalBalance = z.infer<typeof JournalBalanceSchema>;

export const getJournalBalanceInBaseCurrency = async ({
  tx,
  journalEntryId,
}: {
  tx: Tx;
  journalEntryId: JournalEntry["id"];
}): Promise<JournalBalance> => {
  const [row] = await tx
    .select({
      baseCurrency: accountingSettingsTable.baseCurrency,
      balance: castCurrencyValue(
        baseCurrencySql.sum({
          amount: sql`(${postingsTable.debit} - ${postingsTable.credit})`,
          exchangeRate: postingsTable.exchangeRate,
        }),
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

  return JournalBalanceSchema.parse(row);
};
