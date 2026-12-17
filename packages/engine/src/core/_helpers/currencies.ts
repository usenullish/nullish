import type { Tx } from "@usenullish/nullish-db";
import { selectMany } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { inArray } from "drizzle-orm";

type SelectCurrencies = Records["Core"]["Currencies"]["Select"];

export const listCurrencies = ({
  tx,
  codes,
}: {
  tx: Tx;
  codes: [SelectCurrencies["code"], ...SelectCurrencies["code"][]];
}): Promise<SelectCurrencies[]> =>
  selectMany({
    tx,
    table: DbSchema.Core.Currencies.CurrenciesSchema,
    schema: RecordsSchema.Core.CurrenciesSchema.SelectCurrenciesSchema,
    where: inArray(DbSchema.Core.Currencies.CurrenciesSchema.code, codes),
  });
