import { type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { DbDeletableStore, DbStore, DbStoreInitArgs } from "../../store";
import { DbRecordsById } from "../../_records/records-by-id";
import { EngineError } from "../../errors";

type SelectPayslips = Records["Payroll"]["Payslips"]["Select"];
type UpdatePayslips = Records["Payroll"]["Payslips"]["Update"];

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
