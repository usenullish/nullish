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

type SelectPayslipStatutoryAdminCosts = Records["Payroll"]["PayslipStatutoryAdminCosts"]["Select"];
type InsertPayslipStatutoryAdminCosts = Records["Payroll"]["PayslipStatutoryAdminCosts"]["Insert"];
type UpdatePayslipStatutoryAdminCosts = Records["Payroll"]["PayslipStatutoryAdminCosts"]["Update"];
type PayslipStatutoryAdminCostsSortField = DbRecordsSortField<
  Db["Payroll"]["PayslipStatutoryAdminCosts"]
>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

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

export class DbCollectionPayslipStatutoryAdminCosts
  extends DbCollectionRecordsById<
    Db["Payroll"]["PayslipStatutoryAdminCosts"],
    SelectOrganizations["id"]
  >
  implements
    DbCollectionStore<
      SelectPayslipStatutoryAdminCosts,
      InsertPayslipStatutoryAdminCosts,
      PayslipStatutoryAdminCostsSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema,
      foreignKeyColumn: DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionPayslipStatutoryAdminCosts {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<PayslipStatutoryAdminCostsSortField>,
  ): Promise<Result<DbListResult<SelectPayslipStatutoryAdminCosts>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryAdminCostsSchema,
      ...args,
    });
  }

  async insert(_args: {
    values: InsertPayslipStatutoryAdminCosts;
  }): Promise<Result<SelectPayslipStatutoryAdminCosts>> {
    return {
      status: "error",
      err: new EngineError("Inserting payslip statutory admin costs is not supported."),
    };
  }
}
