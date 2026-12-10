import { type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbDeletableStore,
  DbListWithCountArgs,
  DbListResult,
  DbStoreInitArgs,
} from "../../store";
import { DbChildCollectionRecordsById } from "../../_records/child-collection-records-by-id";
import { DbRecordsById } from "../../_records/records-by-id";
import type { DbRecordsSortField } from "../../_records/records";

type SelectEmploymentContributions = Records["Payroll"]["EmploymentContributions"]["Select"];
type InsertEmploymentContributions = Records["Payroll"]["EmploymentContributions"]["Insert"];

type EmploymentContributionsSortField = DbRecordsSortField<
  Db["Payroll"]["EmploymentContributions"]
>;

type SelectEmployments = Records["Payroll"]["Employments"]["Select"];

export class DbEmploymentContributions
  extends DbRecordsById<Db["Payroll"]["EmploymentContributions"]>
  implements DbDeletableStore<SelectEmploymentContributions, SelectEmploymentContributions["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbEmploymentContributions {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectEmploymentContributions["id"];
  }): Promise<Result<Option<SelectEmploymentContributions>>> {
    return this._queryOneById({
      id,
      schema:
        RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectEmploymentContributions["id"];
  }): Promise<Result<Option<SelectEmploymentContributions>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema:
        RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema,
    });
  }
}

export class DbCollectionEmploymentContributions
  extends DbChildCollectionRecordsById<
    Db["Payroll"]["EmploymentContributions"],
    SelectEmployments["id"]
  >
  implements
    DbCollectionStore<
      SelectEmploymentContributions,
      InsertEmploymentContributions,
      EmploymentContributionsSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectEmployments["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema,
      foreignKeyColumn:
        DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema.employmentId,
      parentTable: DbSchema.Payroll.Employments.EmploymentsSchema,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectEmployments["id"]>,
  ): DbCollectionEmploymentContributions {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<EmploymentContributionsSortField>,
  ): Promise<Result<DbListResult<SelectEmploymentContributions>>> {
    return this._queryWithForeignKeyId({
      schema:
        RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema,
      ...args,
    });
  }

  insert({
    values,
  }: {
    values: InsertEmploymentContributions;
  }): Promise<Result<SelectEmploymentContributions>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema:
        RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema,
    });
  }
}
