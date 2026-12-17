import { assertNonNullish } from "@usenullish/nullish-common";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { DbSchema, LegalForm, type PostgresDbInstance } from "@usenullish/nullish-schema/db";
import { sql } from "drizzle-orm";

export const openTestDb = async (): Promise<DbInstance> => {
  const opened = await openDb();

  if (opened.status === "error") {
    throw opened.err;
  }

  return opened.result;
};

export const TEST_USER_ID = "user-00000000-0000-4000-8000-000000000000";

const users = DbSchema.Auth.Auth.users;
const organizations = DbSchema.Core.Organizations.OrganizationsSchema;

export const resetDb = async ({ db }: { db: PostgresDbInstance }): Promise<void> => {
  await db.execute(sql`TRUNCATE auth.users, core.organizations, audit.logs CASCADE;`);
};

export const seedUser = async ({ db }: { db: PostgresDbInstance }): Promise<void> => {
  await db.insert(users).values({
    id: TEST_USER_ID,
    name: TEST_USER_ID,
    email: `${TEST_USER_ID}@test.dev`,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const createOrganization = async ({ db }: { db: PostgresDbInstance }): Promise<string> => {
  const [org] = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
    return tx
      .insert(organizations)
      .values({ name: `Org ${crypto.randomUUID()}`, legalForm: LegalForm.LLC })
      .returning();
  });
  assertNonNullish(org);
  return org.id;
};
