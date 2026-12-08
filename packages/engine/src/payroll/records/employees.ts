import { notEmptyString, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { DbCollectionStoreInitArgs, DbListResult, DbListWithCountArgs } from "../../store";
import { DbCollectionRecordsById } from "../../_records/collection-records-by-id";
import type { DbRecordsSortField } from "../../_records/records";
import { or } from "drizzle-orm";
import { ilikeContains } from "../../_query/helpers";

type SelectEmployees = Records["Payroll"]["Employees"]["Select"];
type FilterEmployees = Records["Payroll"]["Employees"]["Filter"];

type EmployeesSortField = DbRecordsSortField<Db["Payroll"]["Employees"]>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionEmployees extends DbCollectionRecordsById<
  Db["Payroll"]["Employees"],
  SelectOrganizations["id"]
> {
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
}
