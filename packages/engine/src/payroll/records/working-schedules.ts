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

type SelectWorkingSchedules = Records["Payroll"]["WorkingSchedules"]["Select"];
type InsertWorkingSchedules = Records["Payroll"]["WorkingSchedules"]["Insert"];
type UpdateWorkingSchedules = Records["Payroll"]["WorkingSchedules"]["Update"];

type WorkingSchedulesSortField = DbRecordsSortField<Db["Payroll"]["WorkingSchedules"]>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbWorkingSchedules
  extends DbRecordsById<Db["Payroll"]["WorkingSchedules"]>
  implements
    DbStore<SelectWorkingSchedules, SelectWorkingSchedules["id"], UpdateWorkingSchedules>,
    DbDeletableStore<SelectWorkingSchedules, SelectWorkingSchedules["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbWorkingSchedules {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectWorkingSchedules["id"];
  }): Promise<Result<Option<SelectWorkingSchedules>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Payroll.WorkingSchedulesSchema.SelectWorkingSchedulesSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectWorkingSchedules["id"];
  }): Promise<Result<Option<SelectWorkingSchedules>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema: RecordsSchema.Payroll.WorkingSchedulesSchema.SelectWorkingSchedulesSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: Pick<UpdateWorkingSchedules, "version"> &
      Partial<Omit<UpdateWorkingSchedules, "version">>;
    pKey: SelectWorkingSchedules["id"];
  }): Promise<Result<SelectWorkingSchedules>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema: RecordsSchema.Payroll.WorkingSchedulesSchema.SelectWorkingSchedulesSchema,
    });
  }
}

export class DbCollectionWorkingSchedules
  extends DbCollectionRecordsById<Db["Payroll"]["WorkingSchedules"], SelectOrganizations["id"]>
  implements
    DbCollectionStore<SelectWorkingSchedules, InsertWorkingSchedules, WorkingSchedulesSortField>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema,
      foreignKeyColumn: DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionWorkingSchedules {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<WorkingSchedulesSortField>,
  ): Promise<Result<DbListResult<SelectWorkingSchedules>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.WorkingSchedulesSchema.SelectWorkingSchedulesSchema,
      ...args,
    });
  }

  insert({ values }: { values: InsertWorkingSchedules }): Promise<Result<SelectWorkingSchedules>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema: RecordsSchema.Payroll.WorkingSchedulesSchema.SelectWorkingSchedulesSchema,
    });
  }
}
