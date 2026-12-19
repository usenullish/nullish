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

type SelectPayslipIndividualContributions =
  Records["Payroll"]["PayslipIndividualContributions"]["Select"];
type InsertPayslipIndividualContributions =
  Records["Payroll"]["PayslipIndividualContributions"]["Insert"];
type UpdatePayslipIndividualContributions =
  Records["Payroll"]["PayslipIndividualContributions"]["Update"];
type PayslipIndividualContributionsSortField = DbRecordsSortField<
  Db["Payroll"]["PayslipIndividualContributions"]
>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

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

export class DbCollectionPayslipIndividualContributions
  extends DbCollectionRecordsById<
    Db["Payroll"]["PayslipIndividualContributions"],
    SelectOrganizations["id"]
  >
  implements
    DbCollectionStore<
      SelectPayslipIndividualContributions,
      InsertPayslipIndividualContributions,
      PayslipIndividualContributionsSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema,
      foreignKeyColumn:
        DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionPayslipIndividualContributions {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<PayslipIndividualContributionsSortField>,
  ): Promise<Result<DbListResult<SelectPayslipIndividualContributions>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipIndividualContributionsSchema,
      ...args,
    });
  }

  async insert(_args: {
    values: InsertPayslipIndividualContributions;
  }): Promise<Result<SelectPayslipIndividualContributions>> {
    return {
      status: "error",
      err: new EngineError("Inserting payslip individual contributions is not supported."),
    };
  }
}
