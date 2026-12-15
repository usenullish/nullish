import { type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { DbDeletableStore, DbStore, DbStoreInitArgs } from "../../store";
import { DbRecordsById } from "../../_records/records-by-id";

type SelectPayslipStatutoryContributions =
  Records["Payroll"]["PayslipStatutoryContributions"]["Select"];
type UpdatePayslipStatutoryContributions =
  Records["Payroll"]["PayslipStatutoryContributions"]["Update"];

export class DbPayslipStatutoryContributions
  extends DbRecordsById<Db["Payroll"]["PayslipStatutoryContributions"]>
  implements
    DbStore<
      SelectPayslipStatutoryContributions,
      SelectPayslipStatutoryContributions["id"],
      UpdatePayslipStatutoryContributions
    >,
    DbDeletableStore<
      SelectPayslipStatutoryContributions,
      SelectPayslipStatutoryContributions["id"]
    >
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbPayslipStatutoryContributions {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectPayslipStatutoryContributions["id"];
  }): Promise<Result<Option<SelectPayslipStatutoryContributions>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryContributionsSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: UpdatePayslipStatutoryContributions;
    pKey: SelectPayslipStatutoryContributions["id"];
  }): Promise<Result<SelectPayslipStatutoryContributions>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema:
        RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryContributionsSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectPayslipStatutoryContributions["id"];
  }): Promise<Result<Option<SelectPayslipStatutoryContributions>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema:
        RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryContributionsSchema,
    });
  }
}
