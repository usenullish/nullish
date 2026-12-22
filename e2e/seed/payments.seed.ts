import { eq } from "drizzle-orm";
import { OpenOrganizationService } from "../../packages/engine/src/core";
import {
  CivilStatus,
  DbSchema,
  LegalForm,
  LegalSex,
  MembershipRole,
  MigrationProvider,
  SubscriptionStatus,
} from "../../packages/schema/src/db";
import type { Records } from "../../packages/schema/src/records";
import { PAYMENTS_SEED } from "./payments.seed.constants";
import { openE2EDb } from "./_db.seed";
import { signUpE2EUser } from "./_auth.seed";

type Subscription = Records["Subscription"]["Subscriptions"]["Select"];
type OrganizationId = Subscription["organizationId"];
type UserId = Records["Auth"]["Users"]["Select"]["id"];

const instance = await openE2EDb();
const { connection: db } = instance;

const openOrganization = async ({
  userId,
  name,
}: {
  userId: UserId;
  name: string;
}): Promise<OrganizationId> => {
  const result = await OpenOrganizationService.create({
    db,
    userId,
    trialReminder: null,
  }).open({ organization: { name, legalForm: LegalForm.LLC } });

  if (result.status === "error") {
    throw result.err;
  }

  return result.result.id;
};

const updateSubscription = async ({
  organizationId,
  subscription,
}: {
  organizationId: OrganizationId;
  subscription: Pick<Subscription, "status" | "periodEnd"> &
    Partial<Pick<Subscription, "cancelAt">>;
}): Promise<void> => {
  const subscriptions = DbSchema.Subscription.Subscriptions.SubscriptionsSchema;

  await db
    .update(subscriptions)
    .set(subscription)
    .where(eq(subscriptions.organizationId, organizationId));
};

const markDeleted = async ({
  organizationId,
  deletedAt,
}: {
  organizationId: OrganizationId;
  deletedAt: Date;
}): Promise<void> => {
  const organizations = DbSchema.Core.Organizations.OrganizationsSchema;

  await db.update(organizations).set({ deletedAt }).where(eq(organizations.id, organizationId));
};

const addExpiredTrialRecords = async ({
  organizationId,
  userId,
}: {
  organizationId: OrganizationId;
  userId: UserId;
}): Promise<void> => {
  const { employeeId, batchId, migrationId } = PAYMENTS_SEED.expiredTrialRecords;

  await db.insert(DbSchema.Payroll.Employees.EmployeesSchema).values({
    id: employeeId,
    organizationId,
    firstName: "Anne",
    lastName: "Muster",
    legalSex: LegalSex.FEMALE,
    bornOn: new Date("1990-01-01"),
    nationality: "CH",
    civilStatus: CivilStatus.SINGLE,
    postalCode: "3000",
    city: "Bern",
    country: "CH",
    language: "de",
  });

  await db.insert(DbSchema.Payroll.Batches.BatchesSchema).values({
    id: batchId,
    organizationId,
    startOn: new Date("2026-01-01"),
    endOn: new Date("2026-01-31"),
  });

  await db.insert(DbSchema.Migration.Migrations.MigrationsSchema).values({
    id: migrationId,
    organizationId,
    userId,
    provider: MigrationProvider.BEXIO,
  });
};

const addMember = async ({
  organizationId,
  user,
}: {
  organizationId: OrganizationId;
  user: Parameters<typeof signUpE2EUser>[0]["user"];
}): Promise<void> => {
  const userId = await signUpE2EUser({ db, user });

  const memberships = DbSchema.Core.Memberships.MembershipsSchema;

  await db.insert(memberships).values({ organizationId, userId, role: MembershipRole.REVIEWER });
};

const addWorkingSchedule = async ({
  organizationId,
}: {
  organizationId: OrganizationId;
}): Promise<void> => {
  const workingSchedules = DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema;

  await db.insert(workingSchedules).values({ organizationId, weeklyHours: 42 });
};

const addEmployee = async ({
  organizationId,
  employee,
}: {
  organizationId: OrganizationId;
  employee: Pick<Records["Payroll"]["Employees"]["Select"], "firstName" | "lastName">;
}): Promise<void> => {
  const employees = DbSchema.Payroll.Employees.EmployeesSchema;

  await db.insert(employees).values({
    ...employee,
    organizationId,
    legalSex: LegalSex.FEMALE,
    bornOn: new Date("1990-01-01"),
    nationality: "CH",
    civilStatus: CivilStatus.SINGLE,
    postalCode: "3000",
    city: "Bern",
    country: "CH",
    language: "de",
  });
};

try {
  const userId = await signUpE2EUser({ db, user: PAYMENTS_SEED.user });

  const DAY_MS = 24 * 60 * 60 * 1000;
  const yesterday = new Date(Date.now() - DAY_MS);
  const inSevenDays = new Date(Date.now() + 7 * DAY_MS);

  const expiredTrialId = await openOrganization({
    userId,
    ...PAYMENTS_SEED.organizations.expiredTrial,
  });

  await addExpiredTrialRecords({ organizationId: expiredTrialId, userId });

  await updateSubscription({
    organizationId: expiredTrialId,
    subscription: { status: SubscriptionStatus.TRIALING, periodEnd: yesterday },
  });

  const pastDueId = await openOrganization({
    userId,
    ...PAYMENTS_SEED.organizations.pastDue,
  });

  await updateSubscription({
    organizationId: pastDueId,
    subscription: { status: SubscriptionStatus.PAST_DUE, periodEnd: yesterday },
  });

  const deletedId = await openOrganization({
    userId,
    ...PAYMENTS_SEED.organizations.deleted,
  });

  await updateSubscription({
    organizationId: deletedId,
    subscription: { status: SubscriptionStatus.PAST_DUE, periodEnd: yesterday },
  });

  await markDeleted({ organizationId: deletedId, deletedAt: inSevenDays });

  const endingSoonId = await openOrganization({
    userId,
    ...PAYMENTS_SEED.organizations.endingSoon,
  });

  await updateSubscription({
    organizationId: endingSoonId,
    subscription: {
      status: SubscriptionStatus.ACTIVE,
      periodEnd: inSevenDays,
      cancelAt: inSevenDays,
    },
  });

  const endingLaterId = await openOrganization({
    userId,
    ...PAYMENTS_SEED.organizations.endingLater,
  });

  const inThirtyDays = new Date(Date.now() + 30 * DAY_MS);

  await updateSubscription({
    organizationId: endingLaterId,
    subscription: {
      status: SubscriptionStatus.ACTIVE,
      periodEnd: inThirtyDays,
      cancelAt: inThirtyDays,
    },
  });

  const membersLimitId = await openOrganization({
    userId,
    ...PAYMENTS_SEED.organizations.membersLimit,
  });

  for (const member of PAYMENTS_SEED.members) {
    await addMember({ organizationId: membersLimitId, user: member });
  }

  const employeesLimitId = await openOrganization({
    userId,
    ...PAYMENTS_SEED.organizations.employeesLimit,
  });

  await addWorkingSchedule({ organizationId: employeesLimitId });

  for (const employee of PAYMENTS_SEED.employees) {
    await addEmployee({ organizationId: employeesLimitId, employee });
  }

  console.log("E2E payments seeded.");
} finally {
  await instance.close();
}
