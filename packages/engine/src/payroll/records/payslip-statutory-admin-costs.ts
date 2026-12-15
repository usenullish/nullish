import { type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { DbDeletableStore, DbStore, DbStoreInitArgs } from "../../store";
import { DbRecordsById } from "../../_records/records-by-id";

type SelectPayslipStatutoryAdminCosts = Records["Payroll"]["PayslipStatutoryAdminCosts"]["Select"];
type UpdatePayslipStatutoryAdminCosts = Records["Payroll"]["PayslipStatutoryAdminCosts"]["Update"];

export class DbPayslipStatutoryAdminCosts
  extends DbRecordsById<Db["Payroll"]["PayslipStatutoryAdminCosts"]>
  implements
    DbStore<
      SelectPayslipStatutoryAdminCosts,
      SelectPayslipStatutoryAdminCosts["id"],
      UpdatePayslipStatutoryAdminCosts
    >,
    DbDeletableStore<SelectPayslipStatutoryAdminCosts, SelectPayslipStatutoryAdminCosts["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbPayslipStatutoryAdminCosts {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectPayslipStatutoryAdminCosts["id"];
  }): Promise<Result<Option<SelectPayslipStatutoryAdminCosts>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryAdminCostsSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: UpdatePayslipStatutoryAdminCosts;
    pKey: SelectPayslipStatutoryAdminCosts["id"];
  }): Promise<Result<SelectPayslipStatutoryAdminCosts>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryAdminCostsSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectPayslipStatutoryAdminCosts["id"];
  }): Promise<Result<Option<SelectPayslipStatutoryAdminCosts>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryAdminCostsSchema,
    });
  }
}
