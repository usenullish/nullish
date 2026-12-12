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

type SelectExemptionWaivers = Records["Payroll"]["ExemptionWaivers"]["Select"];
type InsertExemptionWaivers = Records["Payroll"]["ExemptionWaivers"]["Insert"];
type UpdateExemptionWaivers = Records["Payroll"]["ExemptionWaivers"]["Update"];

type ExemptionWaiversSortField = DbRecordsSortField<Db["Payroll"]["ExemptionWaivers"]>;

type SelectEmployments = Records["Payroll"]["Employments"]["Select"];

export class DbExemptionWaivers
  extends DbRecordsById<Db["Payroll"]["ExemptionWaivers"]>
  implements
    DbStore<SelectExemptionWaivers, SelectExemptionWaivers["id"], UpdateExemptionWaivers>,
    DbDeletableStore<SelectExemptionWaivers, SelectExemptionWaivers["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.ExemptionWaivers.ExemptionWaiversSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbExemptionWaivers {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectExemptionWaivers["id"];
  }): Promise<Result<Option<SelectExemptionWaivers>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.ExemptionWaiversSchema.SelectExemptionWaiversSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: UpdateExemptionWaivers;
    pKey: SelectExemptionWaivers["id"];
  }): Promise<Result<SelectExemptionWaivers>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema: RecordsSchema.Payroll.ExemptionWaiversSchema.SelectExemptionWaiversSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectExemptionWaivers["id"];
  }): Promise<Result<Option<SelectExemptionWaivers>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema: RecordsSchema.Payroll.ExemptionWaiversSchema.SelectExemptionWaiversSchema,
    });
  }
}

export class DbCollectionExemptionWaivers
  extends DbChildCollectionRecordsById<Db["Payroll"]["ExemptionWaivers"], SelectEmployments["id"]>
  implements
    DbCollectionStore<SelectExemptionWaivers, InsertExemptionWaivers, ExemptionWaiversSortField>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectEmployments["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.ExemptionWaivers.ExemptionWaiversSchema,
      foreignKeyColumn: DbSchema.Payroll.ExemptionWaivers.ExemptionWaiversSchema.employmentId,
      parentTable: DbSchema.Payroll.Employments.EmploymentsSchema,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectEmployments["id"]>,
  ): DbCollectionExemptionWaivers {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<ExemptionWaiversSortField>,
  ): Promise<Result<DbListResult<SelectExemptionWaivers>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.ExemptionWaiversSchema.SelectExemptionWaiversSchema,
      ...args,
    });
  }

  insert({ values }: { values: InsertExemptionWaivers }): Promise<Result<SelectExemptionWaivers>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema: RecordsSchema.Payroll.ExemptionWaiversSchema.SelectExemptionWaiversSchema,
    });
  }
}
