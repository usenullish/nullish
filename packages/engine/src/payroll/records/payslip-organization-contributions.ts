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

type SelectPayslipOrganizationContributions =
  Records["Payroll"]["PayslipOrganizationContributions"]["Select"];
type InsertPayslipOrganizationContributions =
  Records["Payroll"]["PayslipOrganizationContributions"]["Insert"];
type UpdatePayslipOrganizationContributions =
  Records["Payroll"]["PayslipOrganizationContributions"]["Update"];
type PayslipOrganizationContributionsSortField = DbRecordsSortField<
  Db["Payroll"]["PayslipOrganizationContributions"]
>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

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

export class DbCollectionPayslipOrganizationContributions
  extends DbCollectionRecordsById<
    Db["Payroll"]["PayslipOrganizationContributions"],
    SelectOrganizations["id"]
  >
  implements
    DbCollectionStore<
      SelectPayslipOrganizationContributions,
      InsertPayslipOrganizationContributions,
      PayslipOrganizationContributionsSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema,
      foreignKeyColumn:
        DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionPayslipOrganizationContributions {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<PayslipOrganizationContributionsSortField>,
  ): Promise<Result<DbListResult<SelectPayslipOrganizationContributions>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipOrganizationContributionsSchema,
      ...args,
    });
  }

  async insert(_args: {
    values: InsertPayslipOrganizationContributions;
  }): Promise<Result<SelectPayslipOrganizationContributions>> {
    return {
      status: "error",
      err: new EngineError("Inserting payslip organization contributions is not supported."),
    };
  }
}
