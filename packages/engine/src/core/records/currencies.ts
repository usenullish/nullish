import type { Option, Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { DbListWithCountArgs, DbListResult, DbStoreInitArgs } from "../../store";
import type { DbRecordsSortField } from "../../_records/records";
import { DbReadonlyRecords } from "../../_records/readonly-records";

type SelectCurrencies = Records["Core"]["Currencies"]["Select"];
type CurrenciesSortField = DbRecordsSortField<Db["Core"]["Currencies"]>;

export class DbCurrencies extends DbReadonlyRecords<"code", Db["Core"]["Currencies"]> {
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Core.Currencies.CurrenciesSchema,
      pKey: "code",
    });
  }

  static create(args: DbStoreInitArgs): DbCurrencies {
    return new this(args);
  }

  find({ pKey }: { pKey: SelectCurrencies["code"] }): Promise<Result<Option<SelectCurrencies>>> {
    return this._queryOneByPKey({
      pKey,
      schema: RecordsSchema.Core.CurrenciesSchema.SelectCurrenciesSchema,
    });
  }

  list(
    args: DbListWithCountArgs<CurrenciesSortField>,
  ): Promise<Result<DbListResult<SelectCurrencies>>> {
    return this._query({
      schema: RecordsSchema.Core.CurrenciesSchema.SelectCurrenciesSchema,
      ...args,
    });
  }
}
