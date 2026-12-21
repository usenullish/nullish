import type { Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbListWithCountArgs,
  DbListResult,
} from "../../store";
import { DbCollectionRecordsById } from "../../_records/collection-records-by-id";
import type { DbRecordsSortField } from "../../_records/records";
import { EngineError } from "../../errors";

type SelectBatchExchangeRates = Records["Payroll"]["BatchExchangeRates"]["Select"];
type InsertBatchExchangeRates = Records["Payroll"]["BatchExchangeRates"]["Insert"];
type BatchExchangeRatesSortField = DbRecordsSortField<Db["Payroll"]["BatchExchangeRates"]>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionBatchExchangeRates
  extends DbCollectionRecordsById<Db["Payroll"]["BatchExchangeRates"], SelectOrganizations["id"]>
  implements
    DbCollectionStore<
      SelectBatchExchangeRates,
      InsertBatchExchangeRates,
      BatchExchangeRatesSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema,
      foreignKeyColumn: DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionBatchExchangeRates {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<BatchExchangeRatesSortField>,
  ): Promise<Result<DbListResult<SelectBatchExchangeRates>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.BatchExchangeRatesSchema.SelectBatchExchangeRatesSchema,
      ...args,
    });
  }

  async insert(_args: {
    values: InsertBatchExchangeRates;
  }): Promise<Result<SelectBatchExchangeRates>> {
    return {
      status: "error",
      err: new EngineError("Inserting batch exchange rates is not supported."),
    };
  }
}
