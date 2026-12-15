import { type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { DbDeletableStore, DbStore, DbStoreInitArgs } from "../../store";
import { DbRecordsById } from "../../_records/records-by-id";
import { EngineError } from "../../errors";

type SelectPayslipIndividualContributions =
  Records["Payroll"]["PayslipIndividualContributions"]["Select"];
type UpdatePayslipIndividualContributions =
  Records["Payroll"]["PayslipIndividualContributions"]["Update"];

export class DbPayslipIndividualContributions
  extends DbRecordsById<Db["Payroll"]["PayslipIndividualContributions"]>
  implements
    DbStore<
      SelectPayslipIndividualContributions,
      SelectPayslipIndividualContributions["id"],
      UpdatePayslipIndividualContributions
    >,
    DbDeletableStore<
      SelectPayslipIndividualContributions,
      SelectPayslipIndividualContributions["id"]
    >
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbPayslipIndividualContributions {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectPayslipIndividualContributions["id"];
  }): Promise<Result<Option<SelectPayslipIndividualContributions>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipIndividualContributionsSchema,
    });
  }

  async update(_args: {
    values: UpdatePayslipIndividualContributions;
    pKey: SelectPayslipIndividualContributions["id"];
  }): Promise<Result<SelectPayslipIndividualContributions>> {
    return {
      status: "error",
      err: new EngineError("Payslip individual contributions cannot be updated with a record."),
    };
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectPayslipIndividualContributions["id"];
  }): Promise<Result<Option<SelectPayslipIndividualContributions>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema:
        RecordsSchema.Payroll.PayslipsSchema.SelectPayslipIndividualContributionsSchema,
    });
  }
}
