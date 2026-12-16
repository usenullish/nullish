import { type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbListWithCountArgs,
  DbListResult,
  DbStore,
  DbStoreInitArgs,
} from "../../store";
import { DbChildCollectionRecordsById } from "../../_records/child-collection-records-by-id";
import { DbRecordsById } from "../../_records/records-by-id";
import type { DbRecordsSortField } from "../../_records/records";
import { EngineError } from "../../errors";

type SelectSalaryCertificates = Records["Payroll"]["SalaryCertificates"]["Select"];
type InsertSalaryCertificates = Records["Payroll"]["SalaryCertificates"]["Insert"];
type UpdateSalaryCertificates = Records["Payroll"]["SalaryCertificates"]["Update"];

type SalaryCertificatesSortField = DbRecordsSortField<Db["Payroll"]["SalaryCertificates"]>;

type SelectEmployees = Records["Payroll"]["Employees"]["Select"];

export class DbSalaryCertificates
  extends DbRecordsById<Db["Payroll"]["SalaryCertificates"]>
  implements
    DbStore<SelectSalaryCertificates, SelectSalaryCertificates["id"], UpdateSalaryCertificates>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbSalaryCertificates {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectSalaryCertificates["id"];
  }): Promise<Result<Option<SelectSalaryCertificates>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema,
    });
  }

  async update(_args: {
    values: UpdateSalaryCertificates;
    pKey: SelectSalaryCertificates["id"];
  }): Promise<Result<SelectSalaryCertificates>> {
    return {
      status: "error",
      err: new EngineError("Salary certificates cannot be updated with a record."),
    };
  }
}

export class DbCollectionSalaryCertificates
  extends DbChildCollectionRecordsById<Db["Payroll"]["SalaryCertificates"], SelectEmployees["id"]>
  implements
    DbCollectionStore<
      SelectSalaryCertificates,
      InsertSalaryCertificates,
      SalaryCertificatesSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectEmployees["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema,
      foreignKeyColumn: DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema.employeeId,
      parentTable: DbSchema.Payroll.Employees.EmployeesSchema,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectEmployees["id"]>,
  ): DbCollectionSalaryCertificates {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<SalaryCertificatesSortField>,
  ): Promise<Result<DbListResult<SelectSalaryCertificates>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema,
      ...args,
    });
  }

  async insert(_args: {
    values: InsertSalaryCertificates;
  }): Promise<Result<SelectSalaryCertificates>> {
    return {
      status: "error",
      err: new EngineError("Salary certificates cannot be inserted with a record."),
    };
  }
}
