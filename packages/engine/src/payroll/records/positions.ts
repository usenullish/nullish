import { type Option, type Result } from "@usenullish/nullish-common";
import { gte, isNull, or, sql } from "drizzle-orm";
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

type SelectPositions = Records["Payroll"]["Positions"]["Select"];
type InsertPositions = Records["Payroll"]["Positions"]["Insert"];
type UpdatePositions = Records["Payroll"]["Positions"]["Update"];
type FilterPositions = Records["Payroll"]["Positions"]["Filter"];

type PositionsSortField = DbRecordsSortField<Db["Payroll"]["Positions"]>;

type SelectEmployments = Records["Payroll"]["Employments"]["Select"];

export class DbPositions
  extends DbRecordsById<Db["Payroll"]["Positions"]>
  implements
    DbStore<SelectPositions, SelectPositions["id"], UpdatePositions>,
    DbDeletableStore<SelectPositions, SelectPositions["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.Employments.PositionsSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbPositions {
    return new this(args);
  }

  find({ pKey: id }: { pKey: SelectPositions["id"] }): Promise<Result<Option<SelectPositions>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema,
    });
  }

  delete({ pKey: id }: { pKey: SelectPositions["id"] }): Promise<Result<Option<SelectPositions>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: UpdatePositions;
    pKey: SelectPositions["id"];
  }): Promise<Result<SelectPositions>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema,
    });
  }
}

export class DbCollectionPositions
  extends DbChildCollectionRecordsById<Db["Payroll"]["Positions"], SelectEmployments["id"]>
  implements DbCollectionStore<SelectPositions, InsertPositions, PositionsSortField>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectEmployments["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.Employments.PositionsSchema,
      foreignKeyColumn: DbSchema.Payroll.Employments.PositionsSchema.employmentId,
      parentTable: DbSchema.Payroll.Employments.EmploymentsSchema,
    });
  }

  static create(args: DbCollectionStoreInitArgs<SelectEmployments["id"]>): DbCollectionPositions {
    return new this(args);
  }

  list({
    filters,
    ...args
  }: DbListWithCountArgs<PositionsSortField, FilterPositions>): Promise<
    Result<DbListResult<SelectPositions>>
  > {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema,
      ...args,
      filters: {
        values: filters ?? {},
        schema: RecordsSchema.Payroll.EmploymentsSchema.FilterPositionsSchema,
        where: ({ includeEnded }) =>
          includeEnded === true
            ? undefined
            : or(isNull(this._table.endOn), gte(this._table.endOn, sql`current_date`)),
      },
    });
  }

  insert({ values }: { values: InsertPositions }): Promise<Result<SelectPositions>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema,
    });
  }
}
