import { type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbStore,
  DbStoreInitArgs,
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbListResult,
  DbListWithCountArgs,
} from "../../store";
import { DbCollectionRecordsById } from "../../_records/collection-records-by-id";
import type { DbRecordsSortField } from "../../_records/records";
import { DbRecordsById } from "../../_records/records-by-id";
import { EngineError } from "../../errors";

type SelectSalaryCertificateAttributes =
  Records["Payroll"]["SalaryCertificateAttributes"]["Select"];
type InsertSalaryCertificateAttributes =
  Records["Payroll"]["SalaryCertificateAttributes"]["Insert"];
type UpdateSalaryCertificateAttributes =
  Records["Payroll"]["SalaryCertificateAttributes"]["Update"];
type SalaryCertificateAttributesSortField = DbRecordsSortField<
  Db["Payroll"]["SalaryCertificateAttributes"]
>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbSalaryCertificateAttributes
  extends DbRecordsById<Db["Payroll"]["SalaryCertificateAttributes"]>
  implements
    DbStore<
      SelectSalaryCertificateAttributes,
      SelectSalaryCertificateAttributes["id"],
      UpdateSalaryCertificateAttributes
    >
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbSalaryCertificateAttributes {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectSalaryCertificateAttributes["id"];
  }): Promise<Result<Option<SelectSalaryCertificateAttributes>>> {
    return this._queryOneById({
      id,
      schema:
        RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificateAttributesSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: UpdateSalaryCertificateAttributes;
    pKey: SelectSalaryCertificateAttributes["id"];
  }): Promise<Result<SelectSalaryCertificateAttributes>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema:
        RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificateAttributesSchema,
    });
  }
}

export class DbCollectionSalaryCertificateAttributes
  extends DbCollectionRecordsById<
    Db["Payroll"]["SalaryCertificateAttributes"],
    SelectOrganizations["id"]
  >
  implements
    DbCollectionStore<
      SelectSalaryCertificateAttributes,
      InsertSalaryCertificateAttributes,
      SalaryCertificateAttributesSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema,
      foreignKeyColumn:
        DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionSalaryCertificateAttributes {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<SalaryCertificateAttributesSortField>,
  ): Promise<Result<DbListResult<SelectSalaryCertificateAttributes>>> {
    return this._queryWithForeignKeyId({
      schema:
        RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificateAttributesSchema,
      ...args,
    });
  }

  async insert(_args: {
    values: InsertSalaryCertificateAttributes;
  }): Promise<Result<SelectSalaryCertificateAttributes>> {
    return {
      status: "error",
      err: new EngineError("Inserting salary certificate attributes is not supported."),
    };
  }
}
