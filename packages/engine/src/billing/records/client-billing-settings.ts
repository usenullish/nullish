import type { Option, Result } from "@usenullish/nullish-common";
import { type Db, DbSchema, type QueryArgs } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbDeletableStore,
  DbListResult,
  DbStore,
  DbStoreInitArgs,
} from "../../store";
import { DbChildCollectionRecordsById } from "../../_records/child-collection-records-by-id";
import { DbRecordsById } from "../../_records/records-by-id";
import type { DbRecordsSortField } from "../../_records/records";

type SelectClientBillingSettings = Records["Billing"]["ClientBillingSettings"]["Select"];
type InsertClientBillingSettings = Records["Billing"]["ClientBillingSettings"]["Insert"];
type UpdateClientBillingSettings = Records["Billing"]["ClientBillingSettings"]["Update"];

type ClientBillingSettingsSortField = DbRecordsSortField<Db["Billing"]["ClientBillingSettings"]>;

type SelectClients = Records["Billing"]["Clients"]["Select"];

export class DbClientBillingSettings
  extends DbRecordsById<Db["Billing"]["ClientBillingSettings"]>
  implements
    DbStore<
      SelectClientBillingSettings,
      SelectClientBillingSettings["id"],
      UpdateClientBillingSettings
    >,
    DbDeletableStore<SelectClientBillingSettings, SelectClientBillingSettings["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbClientBillingSettings {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectClientBillingSettings["id"];
  }): Promise<Result<Option<SelectClientBillingSettings>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Billing.ClientBillingSchema.SelectClientBillingSettingsSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectClientBillingSettings["id"];
  }): Promise<Result<Option<SelectClientBillingSettings>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema: RecordsSchema.Billing.ClientBillingSchema.SelectClientBillingSettingsSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: Pick<UpdateClientBillingSettings, "version"> &
      Partial<Omit<UpdateClientBillingSettings, "version">>;
    pKey: SelectClientBillingSettings["id"];
  }): Promise<Result<SelectClientBillingSettings>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema: RecordsSchema.Billing.ClientBillingSchema.SelectClientBillingSettingsSchema,
    });
  }
}

export class DbCollectionClientBillingSettings
  extends DbChildCollectionRecordsById<Db["Billing"]["ClientBillingSettings"], SelectClients["id"]>
  implements
    DbCollectionStore<
      SelectClientBillingSettings,
      InsertClientBillingSettings,
      ClientBillingSettingsSortField
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectClients["id"]>) {
    super({
      ...args,
      table: DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema,
      foreignKeyColumn: DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema.clientId,
      parentTable: DbSchema.Billing.Clients.ClientsSchema,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectClients["id"]>,
  ): DbCollectionClientBillingSettings {
    return new this(args);
  }

  list(
    args: QueryArgs<ClientBillingSettingsSortField>,
  ): Promise<Result<DbListResult<SelectClientBillingSettings>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Billing.ClientBillingSchema.SelectClientBillingSettingsSchema,
      ...args,
    });
  }

  insert({
    values,
  }: {
    values: InsertClientBillingSettings;
  }): Promise<Result<SelectClientBillingSettings>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema: RecordsSchema.Billing.ClientBillingSchema.SelectClientBillingSettingsSchema,
    });
  }
}
