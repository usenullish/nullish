import { baseCurrencySql } from "@usenullish/nullish-queries";
import { convertFromBaseCurrency, DbSchema } from "@usenullish/nullish-schema/db";
import { type SQL, sql, type SQLWrapper } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;

export const convertToPayslipCurrency = <T extends PgColumn>({ amount }: { amount: T }) =>
  convertFromBaseCurrency({
    amount,
    positiveExchangeRate: payslipsTable.exchangeRate,
    decimalsShift: baseCurrencySql.decimalsShift(),
  }).mapWith(amount);

type CurrencyRate = { exchangeRate: SQLWrapper; decimals: SQLWrapper };

export const convertBetweenCurrencies = ({
  amount,
  from,
  to,
}: {
  amount: SQLWrapper;
  from: CurrencyRate;
  to: CurrencyRate;
}): SQL =>
  sql`ROUND(${amount} * ${from.exchangeRate} / ${to.exchangeRate} * power(10::numeric, ${to.decimals} - ${from.decimals}))`;
