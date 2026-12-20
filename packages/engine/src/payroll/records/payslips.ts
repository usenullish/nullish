import { type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbDeletableStore,
  DbStore,
  DbStoreInitArgs,
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbListResult,
  DbListWithCountArgs,
} from "../../store";
import { DbCollectionRecordsById } from "../../_records/collection-records-by-id";
import type { DbRecordsSortField } from "../../_records/records";
import { DbRecordsById } from "../../_records/records-by-id";
import { EngineError } from "../../errors";

type SelectPayslips = Records["Payroll"]["Payslips"]["Select"];
type InsertPayslips = Records["Payroll"]["Payslips"]["Insert"];
type UpdatePayslips = Records["Payroll"]["Payslips"]["Update"];
type PayslipsSortField = DbRecordsSortField<Db["Payroll"]["Payslips"]>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbPayslips
  extends DbRecordsById<Db["Payroll"]["Payslips"]>
  implements
    DbStore<SelectPayslips, SelectPayslips["id"], UpdatePayslips>,
    DbDeletableStore<SelectPayslips, SelectPayslips["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({ ...args, table: DbSchema.Payroll.Payslips.PayslipsSchema });
  }

  static create(args: DbStoreInitArgs): DbPayslips {
    return new this(args);
  }

  find({ pKey: id }: { pKey: SelectPayslips["id"] }): Promise<Result<Option<SelectPayslips>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    });
  }

  async update(_args: {
    values: UpdatePayslips;
    pKey: SelectPayslips["id"];
  }): Promise<Result<SelectPayslips>> {
    return {
      status: "error",
      err: new EngineError("Payslips cannot be updated with a record."),
    };
  }

  delete({ pKey: id }: { pKey: SelectPayslips["id"] }): Promise<Result<Option<SelectPayslips>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    });
  }
}

export class DbCollectionPayslips
  extends DbCollectionRecordsById<Db["Payroll"]["Payslips"], SelectOrganizations["id"]>
  implements DbCollectionStore<SelectPayslips, InsertPayslips, PayslipsSortField>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.Payslips.PayslipsSchema,
      foreignKeyColumn: DbSchema.Payroll.Payslips.PayslipsSchema.organizationId,
    });
  }

  static create(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>): DbCollectionPayslips {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<PayslipsSortField>,
  ): Promise<Result<DbListResult<SelectPayslips>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
      ...args,
    });
  }

  async insert(_args: { values: InsertPayslips }): Promise<Result<SelectPayslips>> {
    return {
      status: "error",
      err: new EngineError("Inserting payslips is not supported."),
    };
  }
}
