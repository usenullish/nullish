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

type SelectIndividualContributionAmounts =
  Records["Payroll"]["IndividualContributionAmounts"]["Select"];
type InsertIndividualContributionAmounts =
  Records["Payroll"]["IndividualContributionAmounts"]["Insert"];
type UpdateIndividualContributionAmounts =
  Records["Payroll"]["IndividualContributionAmounts"]["Update"];
type FilterIndividualContributionAmounts =
  Records["Payroll"]["IndividualContributionAmounts"]["Filter"];

type IndividualContributionAmountsSortField = DbRecordsSortField<
  Db["Payroll"]["IndividualContributionAmounts"]
>;

type SelectEmployments = Records["Payroll"]["Employments"]["Select"];

export class DbIndividualContributionAmounts
  extends DbRecordsById<Db["Payroll"]["IndividualContributionAmounts"]>
  implements
    DbStore<
      SelectIndividualContributionAmounts,
      SelectIndividualContributionAmounts["id"],
      UpdateIndividualContributionAmounts
    >,
    DbDeletableStore<
      SelectIndividualContributionAmounts,
      SelectIndividualContributionAmounts["id"]
    >
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbIndividualContributionAmounts {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectIndividualContributionAmounts["id"];
  }): Promise<Result<Option<SelectIndividualContributionAmounts>>> {
    return this._queryOneById({
      id,
      schema:
        RecordsSchema.Payroll.IndividualContributionAmountsSchema
          .SelectIndividualContributionAmountsSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectIndividualContributionAmounts["id"];
  }): Promise<Result<Option<SelectIndividualContributionAmounts>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema:
        RecordsSchema.Payroll.IndividualContributionAmountsSchema
          .SelectIndividualContributionAmountsSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: UpdateIndividualContributionAmounts;
    pKey: SelectIndividualContributionAmounts["id"];
  }): Promise<Result<SelectIndividualContributionAmounts>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema:
        RecordsSchema.Payroll.IndividualContributionAmountsSchema
          .SelectIndividualContributionAmountsSchema,
    });
  }
}

export class DbCollectionIndividualContributionAmounts
  extends DbChildCollectionRecordsById<
    Db["Payroll"]["IndividualContributionAmounts"],
    SelectEmployments["id"]
  >
  implements
    DbCollectionStore<
      SelectIndividualContributionAmounts,
      InsertIndividualContributionAmounts,
      IndividualContributionAmountsSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectEmployments["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema,
      foreignKeyColumn:
        DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema
          .employmentId,
      parentTable: DbSchema.Payroll.Employments.EmploymentsSchema,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectEmployments["id"]>,
  ): DbCollectionIndividualContributionAmounts {
    return new this(args);
  }

  list({
    filters,
    ...args
  }: DbListWithCountArgs<
    IndividualContributionAmountsSortField,
    FilterIndividualContributionAmounts
  >): Promise<Result<DbListResult<SelectIndividualContributionAmounts>>> {
    return this._queryWithForeignKeyId({
      schema:
        RecordsSchema.Payroll.IndividualContributionAmountsSchema
          .SelectIndividualContributionAmountsSchema,
      ...args,
      filters: {
        values: filters ?? {},
        schema:
          RecordsSchema.Payroll.IndividualContributionAmountsSchema
            .FilterIndividualContributionAmountsSchema,
        where: ({ includeEnded }) =>
          includeEnded === true
            ? undefined
            : // TODO: extract duplicated code
              or(isNull(this._table.endOn), gte(this._table.endOn, sql`current_date`)),
      },
    });
  }

  insert({
    values,
  }: {
    values: InsertIndividualContributionAmounts;
  }): Promise<Result<SelectIndividualContributionAmounts>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema:
        RecordsSchema.Payroll.IndividualContributionAmountsSchema
          .SelectIndividualContributionAmountsSchema,
    });
  }
}
