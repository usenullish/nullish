import type { Option, Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbDeletableStore,
  DbListResult,
  DbListWithCountArgs,
  DbStore,
  DbStoreInitArgs,
} from "../../store";
import { DbCollectionRecordsById } from "../../_records/collection-records-by-id";
import { DbRecordsById } from "../../_records/records-by-id";
import type { DbRecordsSortField } from "../../_records/records";

type SelectStatutoryAdminCostRates = Records["Payroll"]["StatutoryAdminCostRates"]["Select"];
type InsertStatutoryAdminCostRates = Records["Payroll"]["StatutoryAdminCostRates"]["Insert"];
type UpdateStatutoryAdminCostRates = Records["Payroll"]["StatutoryAdminCostRates"]["Update"];

type StatutoryAdminCostRatesSortField = DbRecordsSortField<
  Db["Payroll"]["StatutoryAdminCostRates"]
>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbStatutoryAdminCostRates
  extends DbRecordsById<Db["Payroll"]["StatutoryAdminCostRates"]>
  implements
    DbStore<
      SelectStatutoryAdminCostRates,
      SelectStatutoryAdminCostRates["id"],
      UpdateStatutoryAdminCostRates
    >,
    DbDeletableStore<SelectStatutoryAdminCostRates, SelectStatutoryAdminCostRates["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbStatutoryAdminCostRates {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectStatutoryAdminCostRates["id"];
  }): Promise<Result<Option<SelectStatutoryAdminCostRates>>> {
    return this._queryOneById({
      id,
      schema:
        RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.SelectStatutoryAdminCostRatesSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectStatutoryAdminCostRates["id"];
  }): Promise<Result<Option<SelectStatutoryAdminCostRates>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema:
        RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.SelectStatutoryAdminCostRatesSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: Pick<UpdateStatutoryAdminCostRates, "version"> &
      Partial<Omit<UpdateStatutoryAdminCostRates, "version">>;
    pKey: SelectStatutoryAdminCostRates["id"];
  }): Promise<Result<SelectStatutoryAdminCostRates>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema:
        RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.SelectStatutoryAdminCostRatesSchema,
    });
  }
}

export class DbCollectionStatutoryAdminCostRates
  extends DbCollectionRecordsById<
    Db["Payroll"]["StatutoryAdminCostRates"],
    SelectOrganizations["id"]
  >
  implements
    DbCollectionStore<
      SelectStatutoryAdminCostRates,
      InsertStatutoryAdminCostRates,
      StatutoryAdminCostRatesSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema,
      foreignKeyColumn:
        DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionStatutoryAdminCostRates {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<StatutoryAdminCostRatesSortField>,
  ): Promise<Result<DbListResult<SelectStatutoryAdminCostRates>>> {
    return this._queryWithForeignKeyId({
      schema:
        RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.SelectStatutoryAdminCostRatesSchema,
      ...args,
    });
  }

  insert({
    values,
  }: {
    values: InsertStatutoryAdminCostRates;
  }): Promise<Result<SelectStatutoryAdminCostRates>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema:
        RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.SelectStatutoryAdminCostRatesSchema,
    });
  }
}
