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

type SelectOrganizationContributionRates =
  Records["Payroll"]["OrganizationContributionRates"]["Select"];
type InsertOrganizationContributionRates =
  Records["Payroll"]["OrganizationContributionRates"]["Insert"];
type UpdateOrganizationContributionRates =
  Records["Payroll"]["OrganizationContributionRates"]["Update"];

type OrganizationContributionRatesSortField = DbRecordsSortField<
  Db["Payroll"]["OrganizationContributionRates"]
>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbOrganizationContributionRates
  extends DbRecordsById<Db["Payroll"]["OrganizationContributionRates"]>
  implements
    DbStore<
      SelectOrganizationContributionRates,
      SelectOrganizationContributionRates["id"],
      UpdateOrganizationContributionRates
    >,
    DbDeletableStore<
      SelectOrganizationContributionRates,
      SelectOrganizationContributionRates["id"]
    >
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbOrganizationContributionRates {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectOrganizationContributionRates["id"];
  }): Promise<Result<Option<SelectOrganizationContributionRates>>> {
    return this._queryOneById({
      id,
      schema:
        RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectOrganizationContributionRates["id"];
  }): Promise<Result<Option<SelectOrganizationContributionRates>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema:
        RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: Pick<UpdateOrganizationContributionRates, "version"> &
      Partial<Omit<UpdateOrganizationContributionRates, "version">>;
    pKey: SelectOrganizationContributionRates["id"];
  }): Promise<Result<SelectOrganizationContributionRates>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema:
        RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema,
    });
  }
}

export class DbCollectionOrganizationContributionRates
  extends DbCollectionRecordsById<
    Db["Payroll"]["OrganizationContributionRates"],
    SelectOrganizations["id"]
  >
  implements
    DbCollectionStore<
      SelectOrganizationContributionRates,
      InsertOrganizationContributionRates,
      OrganizationContributionRatesSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema,
      foreignKeyColumn:
        DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema
          .organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionOrganizationContributionRates {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<OrganizationContributionRatesSortField>,
  ): Promise<Result<DbListResult<SelectOrganizationContributionRates>>> {
    return this._queryWithForeignKeyId({
      schema:
        RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema,
      ...args,
    });
  }

  insert({
    values,
  }: {
    values: InsertOrganizationContributionRates;
  }): Promise<Result<SelectOrganizationContributionRates>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema:
        RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema,
    });
  }
}
