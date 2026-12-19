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

type SelectPayslipStatutoryContributions =
  Records["Payroll"]["PayslipStatutoryContributions"]["Select"];
type InsertPayslipStatutoryContributions =
  Records["Payroll"]["PayslipStatutoryContributions"]["Insert"];
type UpdatePayslipStatutoryContributions =
  Records["Payroll"]["PayslipStatutoryContributions"]["Update"];
type PayslipStatutoryContributionsSortField = DbRecordsSortField<
  Db["Payroll"]["PayslipStatutoryContributions"]
>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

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

export class DbCollectionPayslipStatutoryContributions
  extends DbCollectionRecordsById<
    Db["Payroll"]["PayslipStatutoryContributions"],
    SelectOrganizations["id"]
  >
  implements
    DbCollectionStore<
      SelectPayslipStatutoryContributions,
      InsertPayslipStatutoryContributions,
      PayslipStatutoryContributionsSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema,
      foreignKeyColumn:
        DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionPayslipStatutoryContributions {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<PayslipStatutoryContributionsSortField>,
  ): Promise<Result<DbListResult<SelectPayslipStatutoryContributions>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryContributionsSchema,
      ...args,
    });
  }

  async insert(_args: {
    values: InsertPayslipStatutoryContributions;
  }): Promise<Result<SelectPayslipStatutoryContributions>> {
    return {
      status: "error",
      err: new EngineError("Inserting payslip statutory contributions is not supported."),
    };
  }
}
