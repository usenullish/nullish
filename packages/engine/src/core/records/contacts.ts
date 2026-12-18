import { nonNullish, notEmptyString, type Option, type Result } from "@usenullish/nullish-common";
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
import { and, eq, or } from "drizzle-orm";
import { ilikeContains } from "../../_query/helpers";

type SelectOrganizationContacts = Records["Core"]["OrganizationContacts"]["Select"];
type InsertOrganizationContacts = Records["Core"]["OrganizationContacts"]["Insert"];
type UpdateOrganizationContacts = Records["Core"]["OrganizationContacts"]["Update"];
type FilterOrganizationContacts = Records["Core"]["OrganizationContacts"]["Filter"];
type OrganizationContactsSortField = DbRecordsSortField<Db["Core"]["Contacts"]>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbOrganizationContacts
  extends DbRecordsById<Db["Core"]["Contacts"]>
  implements
    DbStore<
      SelectOrganizationContacts,
      SelectOrganizationContacts["id"],
      UpdateOrganizationContacts
    >,
    DbDeletableStore<SelectOrganizationContacts, SelectOrganizationContacts["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Core.Contacts.OrganizationContactsSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbOrganizationContacts {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectOrganizationContacts["id"];
  }): Promise<Result<Option<SelectOrganizationContacts>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Core.OrganizationContactsSchema.SelectOrganizationContactsSchema,
    });
  }

  delete({
    pKey: id,
  }: {
    pKey: SelectOrganizationContacts["id"];
  }): Promise<Result<Option<SelectOrganizationContacts>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema:
        RecordsSchema.Core.OrganizationContactsSchema.SelectOrganizationContactsSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: Pick<UpdateOrganizationContacts, "version"> &
      Partial<Omit<UpdateOrganizationContacts, "version">>;
    pKey: SelectOrganizationContacts["id"];
  }): Promise<Result<SelectOrganizationContacts>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema:
        RecordsSchema.Core.OrganizationContactsSchema.SelectOrganizationContactsSchema,
    });
  }
}

export class DbCollectionOrganizationContacts
  extends DbCollectionRecordsById<Db["Core"]["Contacts"], SelectOrganizations["id"]>
  implements
    DbCollectionStore<
      SelectOrganizationContacts,
      InsertOrganizationContacts,
      OrganizationContactsSortField,
      FilterOrganizationContacts
    >
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Core.Contacts.OrganizationContactsSchema,
      foreignKeyColumn: DbSchema.Core.Contacts.OrganizationContactsSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionOrganizationContacts {
    return new this(args);
  }

  list({
    filters,
    ...args
  }: DbListWithCountArgs<OrganizationContactsSortField, FilterOrganizationContacts>): Promise<
    Result<DbListResult<SelectOrganizationContacts>>
  > {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Core.OrganizationContactsSchema.SelectOrganizationContactsSchema,
      ...args,
      filters: {
        values: filters,
        schema: RecordsSchema.Core.OrganizationContactsSchema.FilterOrganizationContactsSchema,
        where: ({ type, search }) =>
          and(
            nonNullish(type) ? eq(this._table.type, type) : undefined,
            notEmptyString(search)
              ? or(
                  ilikeContains({ column: this._table.lastName, value: search }),
                  ilikeContains({ column: this._table.firstName, value: search }),
                  ilikeContains({ column: this._table.companyName, value: search }),
                  ilikeContains({ column: this._table.email, value: search }),
                )
              : undefined,
          ),
      },
    });
  }

  insert({
    values,
  }: {
    values: InsertOrganizationContacts;
  }): Promise<Result<SelectOrganizationContacts>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema:
        RecordsSchema.Core.OrganizationContactsSchema.SelectOrganizationContactsSchema,
    });
  }
}
