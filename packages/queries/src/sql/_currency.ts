import { convertToBaseCurrency, DbSchema } from "@usenullish/nullish-schema/db";
import { type SQL, sql, type SQLWrapper, sum } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

const CurrenciesSchema = DbSchema.Core.Currencies.CurrenciesSchema;

const baseCurrenciesTable = alias(CurrenciesSchema, "base_currencies");

const decimalsShift = (): SQL =>
  sql`${baseCurrenciesTable.decimals} - ${CurrenciesSchema.decimals}`;

export const baseCurrencySql = {
  table: baseCurrenciesTable,
  decimalsShift,
  sum: (args: { amount: SQLWrapper; exchangeRate: SQLWrapper }): SQL =>
    sql`COALESCE(${sum(convertToBaseCurrency({ ...args, decimalsShift: decimalsShift() }))}, 0)`,
};
