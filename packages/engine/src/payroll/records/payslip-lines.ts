import type { Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbListWithCountArgs,
  DbListResult,
} from "../../store";
import { DbChildCollectionRecordsById } from "../../_records/child-collection-records-by-id";
import type { DbRecordsSortField } from "../../_records/records";
import { EngineError } from "../../errors";

type SelectPayslipLines = Records["Payroll"]["PayslipLines"]["Select"];
type InsertPayslipLines = Records["Payroll"]["PayslipLines"]["Insert"];

type PayslipLinesSortField = DbRecordsSortField<Db["Payroll"]["PayslipLines"]>;

type SelectPayslips = Records["Payroll"]["Payslips"]["Select"];

export class DbCollectionPayslipLines
  extends DbChildCollectionRecordsById<Db["Payroll"]["PayslipLines"], SelectPayslips["id"]>
  implements DbCollectionStore<SelectPayslipLines, InsertPayslipLines, PayslipLinesSortField>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectPayslips["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.Payslips.PayslipLinesSchema,
      foreignKeyColumn: DbSchema.Payroll.Payslips.PayslipLinesSchema.payslipId,
      parentTable: DbSchema.Payroll.Payslips.PayslipsSchema,
    });
  }

  static create(args: DbCollectionStoreInitArgs<SelectPayslips["id"]>): DbCollectionPayslipLines {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<PayslipLinesSortField>,
  ): Promise<Result<DbListResult<SelectPayslipLines>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema,
      ...args,
    });
  }

  async insert(_args: { values: InsertPayslipLines }): Promise<Result<SelectPayslipLines>> {
    return {
      status: "error",
      err: new EngineError("Payslip lines cannot be inserted with a record."),
    };
  }
}
