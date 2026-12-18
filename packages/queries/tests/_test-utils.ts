import { assertNonNullish } from "@usenullish/nullish-common";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import {
  CivilStatus,
  ContactType,
  DbSchema,
  LegalForm,
  LegalSex,
  type PostgresDbInstance,
} from "@usenullish/nullish-schema/db";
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
const employees = DbSchema.Payroll.Employees.EmployeesSchema;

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

export const createContact = async ({
  db,
  organizationId,
}: {
  db: PostgresDbInstance;
  organizationId: string;
}): Promise<string> => {
  const [contact] = await db
    .insert(DbSchema.Core.Contacts.OrganizationContactsSchema)
    .values({
      organizationId,
      type: ContactType.PAYROLL,
      lastName: "Meier",
      firstName: "Petra",
      phone: "+41440000000",
    })
    .returning();
  assertNonNullish(contact);
  return contact.id;
};

export const createEmployee = async ({
  db,
  organizationId,
}: {
  db: PostgresDbInstance;
  organizationId: string;
}): Promise<string> => {
  const [employee] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName: "Muster",
      firstName: "Hans",
      legalSex: LegalSex.MALE,
      bornOn: new Date("1990-01-01"),
      nationality: "CH",
      civilStatus: CivilStatus.SINGLE,
      postalCode: "3000",
      city: "Bern",
      country: "CH",
      language: "de",
    })
    .returning();
  assertNonNullish(employee);
  return employee.id;
};
