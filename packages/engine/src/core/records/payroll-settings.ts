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

type SelectPayrollSettings = Records["Core"]["PayrollSettings"]["Select"];
type InsertPayrollSettings = Records["Core"]["PayrollSettings"]["Insert"];
type PayrollSettingsSortField = DbRecordsSortField<Db["Core"]["PayrollSettings"]>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionPayrollSettings
  extends DbCollectionRecordsById<Db["Core"]["PayrollSettings"], SelectOrganizations["id"]>
  implements
    DbCollectionStore<SelectPayrollSettings, InsertPayrollSettings, PayrollSettingsSortField>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Core.Payroll.PayrollSettingsSchema,
      foreignKeyColumn: DbSchema.Core.Payroll.PayrollSettingsSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionPayrollSettings {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<PayrollSettingsSortField>,
  ): Promise<Result<DbListResult<SelectPayrollSettings>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Core.PayrollSchema.SelectPayrollSettingsSchema,
      ...args,
    });
  }

  async insert(_args: { values: InsertPayrollSettings }): Promise<Result<SelectPayrollSettings>> {
    return {
      status: "error",
      err: new EngineError("Inserting payroll settings is not supported."),
    };
  }
}
