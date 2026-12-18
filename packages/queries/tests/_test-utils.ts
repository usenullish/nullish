import { assertNonNullish } from "@usenullish/nullish-common";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import {
  CivilStatus,
  ContactType,
  DbSchema,
  LegalForm,
  LegalSex,
  type PostgresDbInstance,
  WorkingTime,
} from "@usenullish/nullish-schema/db";
import { and, eq, sql } from "drizzle-orm";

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
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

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

export const createEmployment = async ({
  db,
  organizationId,
  employeeId,
}: {
  db: PostgresDbInstance;
  organizationId: string;
  employeeId: string;
}): Promise<{ employmentId: string; positionId: string }> => {
  const startOn = new Date("2026-01-01");

  const [schedule] = await db
    .insert(DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema)
    .values({ organizationId, weeklyHours: 42 })
    .returning();
  assertNonNullish(schedule);

  return await db.transaction(async (tx) => {
    const [employment] = await tx
      .insert(DbSchema.Payroll.Employments.EmploymentsSchema)
      .values({ organizationId, employeeId, startOn })
      .returning();
    assertNonNullish(employment);

    const [position] = await tx
      .insert(DbSchema.Payroll.Employments.PositionsSchema)
      .values({
        organizationId,
        employmentId: employment.id,
        startOn,
        workingTime: WorkingTime.STEADY,
        workingScheduleId: schedule.id,
        activityRate: 100,
      })
      .returning();
    assertNonNullish(position);

    return { employmentId: employment.id, positionId: position.id };
  });
};

export const createBatch = async ({
  db,
  organizationId,
  startOn = new Date("2026-03-01"),
  endOn = new Date("2026-03-31"),
}: {
  db: PostgresDbInstance;
  organizationId: string;
  startOn?: Date;
  endOn?: Date;
}): Promise<string> => {
  const [batch] = await db
    .insert(DbSchema.Payroll.Batches.BatchesSchema)
    .values({ organizationId, startOn, endOn })
    .returning();
  assertNonNullish(batch);
  return batch.id;
};

export const createPayslip = async ({
  db,
  ...rest
}: {
  db: PostgresDbInstance;
  organizationId: string;
  batchId: string;
  employmentId: string;
  positionId: string;
}): Promise<string> => {
  const [payslip] = await db
    .insert(DbSchema.Payroll.Payslips.PayslipsSchema)
    .values({
      ...rest,
      startOn: new Date("2026-03-01"),
      endOn: new Date("2026-03-31"),
      currency: "CHF",
      exchangeRate: 1,
    })
    .returning();
  assertNonNullish(payslip);
  return payslip.id;
};

export const createPayslipLine = async ({
  db,
  organizationId,
  payslipId,
  code,
  unitPrice,
}: {
  db: PostgresDbInstance;
  organizationId: string;
  payslipId: string;
  code: string;
  unitPrice: bigint;
}): Promise<void> => {
  const [wageType] = await db
    .select({ id: wageTypes.id })
    .from(wageTypes)
    .where(and(eq(wageTypes.organizationId, organizationId), eq(wageTypes.code, code)));
  assertNonNullish(wageType);

  await db.insert(DbSchema.Payroll.Payslips.PayslipLinesSchema).values({
    organizationId,
    payslipId,
    wageTypeId: wageType.id,
    quantity: 1,
    unitPrice,
  });
};
