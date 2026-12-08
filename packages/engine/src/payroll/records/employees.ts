import { notEmptyString, type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbDeletableStore,
  DbListResult,
  DbListWithCountArgs,
  DbStore,
  DbStoreInitArgs,
} from "../../store";
import { DbRecordsById } from "../../_records/records-by-id";
import { DbCollectionRecordsById } from "../../_records/collection-records-by-id";
import type { DbRecordsSortField } from "../../_records/records";
import { or } from "drizzle-orm";
import { ilikeContains } from "../../_query/helpers";

type SelectEmployees = Records["Payroll"]["Employees"]["Select"];
type InsertEmployees = Records["Payroll"]["Employees"]["Insert"];
type UpdateEmployees = Records["Payroll"]["Employees"]["Update"];
type FilterEmployees = Records["Payroll"]["Employees"]["Filter"];

type EmployeesSortField = DbRecordsSortField<Db["Payroll"]["Employees"]>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbEmployees
  extends DbRecordsById<Db["Payroll"]["Employees"]>
  implements
    DbStore<SelectEmployees, SelectEmployees["id"], UpdateEmployees>,
    DbDeletableStore<SelectEmployees, SelectEmployees["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.Employees.EmployeesSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbEmployees {
    return new this(args);
  }

  find({ pKey: id }: { pKey: SelectEmployees["id"] }): Promise<Result<Option<SelectEmployees>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
    });
  }

  delete({ pKey: id }: { pKey: SelectEmployees["id"] }): Promise<Result<Option<SelectEmployees>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: Pick<UpdateEmployees, "version"> & Partial<Omit<UpdateEmployees, "version">>;
    pKey: SelectEmployees["id"];
  }): Promise<Result<SelectEmployees>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
    });
  }
}

export class DbCollectionEmployees
  extends DbCollectionRecordsById<Db["Payroll"]["Employees"], SelectOrganizations["id"]>
  implements
    DbCollectionStore<SelectEmployees, InsertEmployees, EmployeesSortField, FilterEmployees>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.Employees.EmployeesSchema,
      foreignKeyColumn: DbSchema.Payroll.Employees.EmployeesSchema.organizationId,
    });
  }

  static create(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>): DbCollectionEmployees {
    return new this(args);
  }

  list({
    filters,
    ...args
  }: DbListWithCountArgs<EmployeesSortField, FilterEmployees>): Promise<
    Result<DbListResult<SelectEmployees>>
  > {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
      ...args,
      filters: {
        values: filters,
        schema: RecordsSchema.Payroll.EmployeesSchema.FilterEmployeesSchema,
        where: ({ search }) =>
          notEmptyString(search)
            ? or(
                ilikeContains({ column: this._table.lastName, value: search }),
                ilikeContains({ column: this._table.firstName, value: search }),
                ilikeContains({ column: this._table.socialInsuranceNumber, value: search }),
              )
            : undefined,
      },
    });
  }

  insert({ values }: { values: InsertEmployees }): Promise<Result<SelectEmployees>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
    });
  }
}
