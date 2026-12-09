import { asc } from "drizzle-orm";
import { createSelectSchema } from "drizzle-orm/zod";
import type * as z from "zod";
import { type Result } from "@usenullish/nullish-common";
import { DbSchema, type PostgresDbInstance } from "@usenullish/nullish-schema/db";
import { RecordsSchema } from "@usenullish/nullish-schema/records";
import { selectMany } from "@usenullish/nullish-db";
import { AdminServiceContext, type AdminServiceContextArgs } from "../../_service";

const organizations = DbSchema.Core.Organizations.OrganizationsSchema;

const ListedOrganizationSchema =
  RecordsSchema.Core.OrganizationsSchema.SelectOrganizationsSchema.pick({
    id: true,
    name: true,
  }).extend({
    deletedAt: createSelectSchema(organizations).shape.deletedAt,
  });

export type ListedOrganization = z.infer<typeof ListedOrganizationSchema>;

export class ListOrganizationsService extends AdminServiceContext {
  private constructor(args: AdminServiceContextArgs) {
    super(args);
  }

  static create(args: { db: PostgresDbInstance }): ListOrganizationsService {
    return new this(args);
  }

  list(): Promise<Result<ListedOrganization[]>> {
    return this._withDbContext((tx) =>
      selectMany({
        tx,
        table: organizations,
        schema: ListedOrganizationSchema,
        selection: {
          id: organizations.id,
          name: organizations.name,
          deletedAt: organizations.deletedAt,
        },
        orderBy: [asc(organizations.name)],
      }),
    );
  }
}
