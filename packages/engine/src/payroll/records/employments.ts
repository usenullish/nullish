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
import { gte, isNull, or, sql } from "drizzle-orm";

type SelectEmployments = Records["Payroll"]["Employments"]["Select"];
type InsertEmployments = Records["Payroll"]["Employments"]["Insert"];
type UpdateEmployments = Records["Payroll"]["Employments"]["Update"];

type EmploymentsSortField = DbRecordsSortField<Db["Payroll"]["Employments"]>;
type FilterEmployments = Records["Payroll"]["Employments"]["Filter"];

type SelectEmployees = Records["Payroll"]["Employees"]["Select"];

export class DbEmployments
  extends DbRecordsById<Db["Payroll"]["Employments"]>
  implements
    DbStore<SelectEmployments, SelectEmployments["id"], UpdateEmployments>,
    DbDeletableStore<SelectEmployments, SelectEmployments["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.Employments.EmploymentsSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbEmployments {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectEmployments["id"];
  }): Promise<Result<Option<SelectEmployments>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectEmployments["id"];
  }): Promise<Result<Option<SelectEmployments>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: UpdateEmployments;
    pKey: SelectEmployments["id"];
  }): Promise<Result<SelectEmployments>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    });
  }
}

export class DbCollectionEmployments
  extends DbChildCollectionRecordsById<Db["Payroll"]["Employments"], SelectEmployees["id"]>
  implements
    DbCollectionStore<
      SelectEmployments,
      InsertEmployments,
      EmploymentsSortField,
      FilterEmployments
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectEmployees["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.Employments.EmploymentsSchema,
      foreignKeyColumn: DbSchema.Payroll.Employments.EmploymentsSchema.employeeId,
      parentTable: DbSchema.Payroll.Employees.EmployeesSchema,
    });
  }

  static create(args: DbCollectionStoreInitArgs<SelectEmployees["id"]>): DbCollectionEmployments {
    return new this(args);
  }

  list({
    filters,
    ...args
  }: DbListWithCountArgs<EmploymentsSortField, FilterEmployments>): Promise<
    Result<DbListResult<SelectEmployments>>
  > {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
      ...args,
      filters: {
        values: filters ?? {},
        schema: RecordsSchema.Payroll.EmploymentsSchema.FilterEmploymentsSchema,
        where: ({ includeEnded }) =>
          includeEnded === true
            ? undefined
            : or(isNull(this._table.endOn), gte(this._table.endOn, sql`current_date`)),
      },
    });
  }

  insert({ values }: { values: InsertEmployments }): Promise<Result<SelectEmployments>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    });
  }
}
