import { type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbDeletableStore,
  DbListWithCountArgs,
  DbListResult,
  DbStore,
  DbStoreInitArgs,
} from "../../store";
import { DbChildCollectionRecordsById } from "../../_records/child-collection-records-by-id";
import { DbRecordsById } from "../../_records/records-by-id";
import type { DbRecordsSortField } from "../../_records/records";
import { isNull } from "drizzle-orm";

type SelectBankRelations = Records["Payroll"]["EmployeeBankRelations"]["Select"];
type InsertBankRelations = Records["Payroll"]["EmployeeBankRelations"]["Insert"];
type UpdateBankRelations = Records["Payroll"]["EmployeeBankRelations"]["Update"];

type BankRelationsSortField = DbRecordsSortField<Db["Payroll"]["BankRelations"]>;
type FilterBankRelations = Records["Payroll"]["EmployeeBankRelations"]["Filter"];

type SelectEmployees = Records["Payroll"]["Employees"]["Select"];

export class DbEmployeeBankRelations
  extends DbRecordsById<Db["Payroll"]["BankRelations"]>
  implements
    DbStore<SelectBankRelations, SelectBankRelations["id"], UpdateBankRelations>,
    DbDeletableStore<SelectBankRelations, SelectBankRelations["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbEmployeeBankRelations {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectBankRelations["id"];
  }): Promise<Result<Option<SelectBankRelations>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.EmployeeBankRelationsSchema.SelectEmployeeBankRelationsSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectBankRelations["id"];
  }): Promise<Result<Option<SelectBankRelations>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema:
        RecordsSchema.Payroll.EmployeeBankRelationsSchema.SelectEmployeeBankRelationsSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: UpdateBankRelations;
    pKey: SelectBankRelations["id"];
  }): Promise<Result<SelectBankRelations>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema:
        RecordsSchema.Payroll.EmployeeBankRelationsSchema.SelectEmployeeBankRelationsSchema,
    });
  }
}

export class DbCollectionEmployeeBankRelations
  extends DbChildCollectionRecordsById<Db["Payroll"]["BankRelations"], SelectEmployees["id"]>
  implements
    DbCollectionStore<
      SelectBankRelations,
      InsertBankRelations,
      BankRelationsSortField,
      FilterBankRelations
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectEmployees["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema,
      foreignKeyColumn: DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema.employeeId,
      parentTable: DbSchema.Payroll.Employees.EmployeesSchema,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectEmployees["id"]>,
  ): DbCollectionEmployeeBankRelations {
    return new this(args);
  }

  list({
    filters,
    ...args
  }: DbListWithCountArgs<BankRelationsSortField, FilterBankRelations>): Promise<
    Result<DbListResult<SelectBankRelations>>
  > {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.EmployeeBankRelationsSchema.SelectEmployeeBankRelationsSchema,
      ...args,
      filters: {
        values: filters ?? {},
        schema: RecordsSchema.Payroll.EmployeeBankRelationsSchema.FilterEmployeeBankRelationsSchema,
        where: ({ includeDisabled }) =>
          includeDisabled === true ? undefined : isNull(this._table.disabledAt),
      },
    });
  }

  insert({ values }: { values: InsertBankRelations }): Promise<Result<SelectBankRelations>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema:
        RecordsSchema.Payroll.EmployeeBankRelationsSchema.SelectEmployeeBankRelationsSchema,
    });
  }
}
