import { type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { DbDeletableStore, DbStore, DbStoreInitArgs } from "../../store";
import { DbRecordsById } from "../../_records/records-by-id";

type SelectPayslipOrganizationContributions =
  Records["Payroll"]["PayslipOrganizationContributions"]["Select"];
type UpdatePayslipOrganizationContributions =
  Records["Payroll"]["PayslipOrganizationContributions"]["Update"];

export class DbPayslipOrganizationContributions
  extends DbRecordsById<Db["Payroll"]["PayslipOrganizationContributions"]>
  implements
    DbStore<
      SelectPayslipOrganizationContributions,
      SelectPayslipOrganizationContributions["id"],
      UpdatePayslipOrganizationContributions
    >,
    DbDeletableStore<
      SelectPayslipOrganizationContributions,
      SelectPayslipOrganizationContributions["id"]
    >
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbPayslipOrganizationContributions {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectPayslipOrganizationContributions["id"];
  }): Promise<Result<Option<SelectPayslipOrganizationContributions>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipOrganizationContributionsSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: UpdatePayslipOrganizationContributions;
    pKey: SelectPayslipOrganizationContributions["id"];
  }): Promise<Result<SelectPayslipOrganizationContributions>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema:
        RecordsSchema.Payroll.PayslipsSchema.SelectPayslipOrganizationContributionsSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectPayslipOrganizationContributions["id"];
  }): Promise<Result<Option<SelectPayslipOrganizationContributions>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema:
        RecordsSchema.Payroll.PayslipsSchema.SelectPayslipOrganizationContributionsSchema,
    });
  }
}
