import { type Result } from "@usenullish/nullish-common";
import { DbSchema, type PostgresDbInstance } from "@usenullish/nullish-schema/db";
import { RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";
import * as z from "zod";
import { AdminServiceContext, type AdminServiceContextArgs } from "../../_service";

const UserSchema = z.strictObject({
  userId: RecordsSchema.Auth.UsersSchema.SelectUsersSchema.shape.id,
  name: RecordsSchema.Auth.UsersSchema.SelectUsersSchema.shape.name,
  email: RecordsSchema.Auth.UsersSchema.SelectUsersSchema.shape.email,
});

const UsersSchema = z.array(UserSchema);
type Users = z.infer<typeof UsersSchema>;

const UserWithOrgSchema = UserSchema.extend({
  organizationId:
    RecordsSchema.Core.OrganizationsSchema.SelectOrganizationsSchema.shape.id.nullable(),
  organizationName:
    RecordsSchema.Core.OrganizationsSchema.SelectOrganizationsSchema.shape.name.nullable(),
  role: RecordsSchema.Core.MembershipsSchema.SelectMembershipsSchema.shape.role.nullable(),
});

const UsersWithOrgsSchema = z.array(UserWithOrgSchema);
type UsersWithOrgs = z.infer<typeof UsersWithOrgsSchema>;

export class UsersService extends AdminServiceContext {
  private constructor(args: AdminServiceContextArgs) {
    super(args);
  }

  static create(args: { db: PostgresDbInstance }): UsersService {
    return new this(args);
  }

  list(): Promise<Result<Users>> {
    return this._withDbContext(async (tx) => {
      const rows = await tx
        .select({
          userId: DbSchema.Auth.Users.UsersSchema.id,
          name: DbSchema.Auth.Users.UsersSchema.name,
          email: DbSchema.Auth.Users.UsersSchema.email,
        })
        .from(DbSchema.Auth.Users.UsersSchema);

      return UsersSchema.parse(rows);
    });
  }

  listWithOrganizations(): Promise<Result<UsersWithOrgs>> {
    return this._withDbContext(async (tx) => {
      const rows = await tx
        .select({
          userId: DbSchema.Auth.Users.UsersSchema.id,
          name: DbSchema.Auth.Users.UsersSchema.name,
          email: DbSchema.Auth.Users.UsersSchema.email,
          organizationId: DbSchema.Core.Organizations.OrganizationsSchema.id,
          organizationName: DbSchema.Core.Organizations.OrganizationsSchema.name,
          role: DbSchema.Core.Memberships.MembershipsSchema.role,
        })
        .from(DbSchema.Auth.Users.UsersSchema)
        .leftJoin(
          DbSchema.Core.Memberships.MembershipsSchema,
          eq(
            DbSchema.Core.Memberships.MembershipsSchema.userId,
            DbSchema.Auth.Users.UsersSchema.id,
          ),
        )
        .leftJoin(
          DbSchema.Core.Organizations.OrganizationsSchema,
          eq(
            DbSchema.Core.Memberships.MembershipsSchema.organizationId,
            DbSchema.Core.Organizations.OrganizationsSchema.id,
          ),
        );

      return UsersWithOrgsSchema.parse(rows);
    });
  }
}
