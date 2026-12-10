import type { Option, Result } from "@usenullish/nullish-common";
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
import { DbCollectionRecordsById } from "../../_records/collection-records-by-id";
import { DbRecordsById } from "../../_records/records-by-id";
import type { DbRecordsSortField } from "../../_records/records";

type SelectBatches = Records["Payroll"]["Batches"]["Select"];
type InsertBatches = Records["Payroll"]["Batches"]["Insert"];
type UpdateBatches = Records["Payroll"]["Batches"]["Update"];

type BatchesSortField = DbRecordsSortField<Db["Payroll"]["Batches"]>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbBatches
  extends DbRecordsById<Db["Payroll"]["Batches"]>
  implements
    DbStore<SelectBatches, SelectBatches["id"], UpdateBatches>,
    DbDeletableStore<SelectBatches, SelectBatches["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.Batches.BatchesSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbBatches {
    return new this(args);
  }

  find({ pKey: id }: { pKey: SelectBatches["id"] }): Promise<Result<Option<SelectBatches>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
    });
  }

  delete({ pKey: id }: { pKey: SelectBatches["id"] }): Promise<Result<Option<SelectBatches>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: Pick<UpdateBatches, "version"> & Partial<Omit<UpdateBatches, "version">>;
    pKey: SelectBatches["id"];
  }): Promise<Result<SelectBatches>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
    });
  }
}

export class DbCollectionBatches
  extends DbCollectionRecordsById<Db["Payroll"]["Batches"], SelectOrganizations["id"]>
  implements DbCollectionStore<SelectBatches, InsertBatches, BatchesSortField>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.Batches.BatchesSchema,
      foreignKeyColumn: DbSchema.Payroll.Batches.BatchesSchema.organizationId,
    });
  }

  static create(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>): DbCollectionBatches {
    return new this(args);
  }

  list(args: DbListWithCountArgs<BatchesSortField>): Promise<Result<DbListResult<SelectBatches>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
      ...args,
    });
  }

  insert({ values }: { values: InsertBatches }): Promise<Result<SelectBatches>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
    });
  }
}
