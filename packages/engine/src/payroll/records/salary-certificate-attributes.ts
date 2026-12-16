import { type Option, type Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { DbStore, DbStoreInitArgs } from "../../store";
import { DbRecordsById } from "../../_records/records-by-id";

type SelectSalaryCertificateAttributes =
  Records["Payroll"]["SalaryCertificateAttributes"]["Select"];
type UpdateSalaryCertificateAttributes =
  Records["Payroll"]["SalaryCertificateAttributes"]["Update"];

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
