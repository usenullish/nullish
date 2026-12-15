import { isNullish, type Option, type Result } from "@usenullish/nullish-common";
import { and, gte, isNull, lte, or, sql } from "drizzle-orm";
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

type SelectWages = Records["Payroll"]["Wages"]["Select"];
type InsertWages = Records["Payroll"]["Wages"]["Insert"];
type UpdateWages = Records["Payroll"]["Wages"]["Update"];
type FilterWages = Records["Payroll"]["Wages"]["Filter"];

type WagesSortField = DbRecordsSortField<Db["Payroll"]["Wages"]>;

type SelectEmployments = Records["Payroll"]["Employments"]["Select"];

export class DbWages
  extends DbRecordsById<Db["Payroll"]["Wages"]>
  implements
    DbStore<SelectWages, SelectWages["id"], UpdateWages>,
    DbDeletableStore<SelectWages, SelectWages["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.Wages.WagesSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbWages {
    return new this(args);
  }

  find({ pKey: id }: { pKey: SelectWages["id"] }): Promise<Result<Option<SelectWages>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.WagesSchema.SelectWagesSchema,
    });
  }

  delete({ pKey: id }: { pKey: SelectWages["id"] }): Promise<Result<Option<SelectWages>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema: RecordsSchema.Payroll.WagesSchema.SelectWagesSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: UpdateWages;
    pKey: SelectWages["id"];
  }): Promise<Result<SelectWages>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema: RecordsSchema.Payroll.WagesSchema.SelectWagesSchema,
    });
  }
}

export class DbCollectionWages
  extends DbChildCollectionRecordsById<Db["Payroll"]["Wages"], SelectEmployments["id"]>
  implements DbCollectionStore<SelectWages, InsertWages, WagesSortField>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectEmployments["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.Wages.WagesSchema,
      foreignKeyColumn: DbSchema.Payroll.Wages.WagesSchema.employmentId,
      parentTable: DbSchema.Payroll.Employments.EmploymentsSchema,
    });
  }

  static create(args: DbCollectionStoreInitArgs<SelectEmployments["id"]>): DbCollectionWages {
    return new this(args);
  }

  list({
    filters,
    ...args
  }: DbListWithCountArgs<WagesSortField, FilterWages>): Promise<Result<DbListResult<SelectWages>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.WagesSchema.SelectWagesSchema,
      ...args,
      filters: {
        values: filters ?? {},
        schema: RecordsSchema.Payroll.WagesSchema.FilterWagesSchema,
        where: ({ year }) => {
          const filterYear = isNullish(year)
            ? sql`extract(year from current_date)::int`
            : sql`${year}::int`;

          return and(
            lte(this._table.startOn, sql`make_date(${filterYear}, 12, 31)`),
            or(
              isNull(this._table.endOn),
              gte(this._table.endOn, sql`make_date(${filterYear}, 1, 1)`),
            ),
          );
        },
      },
    });
  }

  insert({ values }: { values: InsertWages }): Promise<Result<SelectWages>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema: RecordsSchema.Payroll.WagesSchema.SelectWagesSchema,
    });
  }
}
