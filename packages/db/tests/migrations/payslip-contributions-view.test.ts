import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { and, eq, type SQL, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  ContributionAmountMethod,
  ContributionPayer,
  ContributionPeriodicity,
  DbSchema,
  DbView,
  IndividualContribution,
  MembershipRole,
  OrganizationContribution,
  PayslipContributionPayer,
  PayslipContributionType,
  StatutoryAdminCostContribution,
  StatutoryContribution,
  SubscriptionStatus,
} from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  individualContributionAmounts,
  memberships,
  organizationContributionRates,
  payslipIndividualContributions,
  payslipOrganizationContributions,
  payslipStatutoryAdminCosts,
  payslipStatutoryContributions,
  resetDb,
  seedUsers,
  statutoryAdminCostRates,
  statutoryContributionRates,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "./_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const payslipContributions = DbView.Payroll.PayslipContributions.PayslipContributionsView;
const subscriptions = DbSchema.Subscription.Subscriptions.SubscriptionsSchema;

const listAs = ({ userId, where }: { userId: string; where: SQL }) =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    return tx.select().from(payslipContributions).where(where);
  });

describe("payroll.payslip_contributions", () => {
  let organizationId: string;
  let employmentId: string;
  let payslipId: string;
  let statutoryRate: typeof statutoryContributionRates.$inferSelect;

  const listOf = (id: string) =>
    listAs({ userId: TEST_USER_ID, where: eq(payslipContributions.payslipId, id) });

  const findOf = async (id: string) => {
    const rows = await listAs({ userId: TEST_USER_ID, where: eq(payslipContributions.id, id) });
    expect(rows).toHaveLength(1);
    const [row] = rows;
    return row;
  };

  const insertStatutoryContribution = async (
    values: Partial<typeof payslipStatutoryContributions.$inferInsert> = {},
  ) => {
    const [row] = await db
      .insert(payslipStatutoryContributions)
      .values({
        organizationId,
        payslipId,
        statutoryContributionRateId: statutoryRate.id,
        payer: PayslipContributionPayer.EMPLOYEE,
        base: 700000n,
        ...values,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertOrganizationContributionRate = async () => {
    const [row] = await db
      .insert(organizationContributionRates)
      .values({
        organizationId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYEE,
        rate: 1.05,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertOrganizationContribution = async (
    values: Partial<typeof payslipOrganizationContributions.$inferInsert> & {
      organizationContributionRateId: string;
    },
  ) => {
    const [row] = await db
      .insert(payslipOrganizationContributions)
      .values({
        organizationId,
        payslipId,
        payer: PayslipContributionPayer.EMPLOYEE,
        base: 700000n,
        ...values,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertIndividualContributionAmount = async () => {
    const [row] = await db
      .insert(individualContributionAmounts)
      .values({
        organizationId,
        employmentId,
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        amount: 25000n,
        periodicity: ContributionPeriodicity.MONTHLY,
        currency: "CHF",
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertIndividualContribution = async (
    values: Partial<typeof payslipIndividualContributions.$inferInsert> & {
      individualContributionAmountId: string;
    },
  ) => {
    const [row] = await db
      .insert(payslipIndividualContributions)
      .values({
        organizationId,
        payslipId,
        payer: PayslipContributionPayer.EMPLOYER,
        amountMethod: ContributionAmountMethod.CALCULATED,
        ...values,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertAdminCostRate = async () => {
    const [row] = await db
      .insert(statutoryAdminCostRates)
      .values({
        organizationId,
        contribution: StatutoryAdminCostContribution.SOCIAL_SECURITY,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertAdminCosts = async (
    values: Partial<typeof payslipStatutoryAdminCosts.$inferInsert> & {
      statutoryAdminCostRateId: string;
    },
  ) => {
    const [row] = await db
      .insert(payslipStatutoryAdminCosts)
      .values({
        organizationId,
        payslipId,
        payer: PayslipContributionPayer.EMPLOYER,
        base: 100000n,
        ...values,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertAllTypes = async () => {
    const organizationRate = await insertOrganizationContributionRate();
    const individualAmount = await insertIndividualContributionAmount();
    const adminCostRate = await insertAdminCostRate();

    return await Promise.all([
      insertStatutoryContribution(),
      insertOrganizationContribution({ organizationContributionRateId: organizationRate.id }),
      insertIndividualContribution({ individualContributionAmountId: individualAmount.id }),
      insertAdminCosts({ statutoryAdminCostRateId: adminCostRate.id }),
    ]);
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const [rate] = await db
      .select()
      .from(statutoryContributionRates)
      .where(eq(statutoryContributionRates.contribution, StatutoryContribution.SOCIAL_SECURITY));
    assertNonNullish(rate);
    statutoryRate = rate;
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    const employeeId = await createEmployee(db, organizationId);
    employmentId = await createEmployment(db, organizationId, employeeId);
    payslipId = await createPayslip(db, organizationId, employmentId);
  });

  describe("statutory", () => {
    test("returns a statutory contribution with its contribution and rate", async () => {
      const contribution = await insertStatutoryContribution();

      expect(await findOf(contribution.id)).toEqual({
        type: PayslipContributionType.STATUTORY,
        id: contribution.id,
        organizationId,
        payslipId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        payer: PayslipContributionPayer.EMPLOYEE,
        amountMethod: null,
        rate: statutoryRate.rate,
        base: 700000n,
        amount: contribution.amount,
        createdAt: contribution.createdAt,
        updatedAt: contribution.updatedAt,
        version: contribution.version,
      });
    });

    test("returns the row of the employee and the row of the employer", async () => {
      await insertStatutoryContribution({ payer: PayslipContributionPayer.EMPLOYEE });
      await insertStatutoryContribution({ payer: PayslipContributionPayer.EMPLOYER });

      const rows = await listOf(payslipId);

      expect(rows.map(({ payer }) => payer).toSorted()).toEqual([
        PayslipContributionPayer.EMPLOYEE,
        PayslipContributionPayer.EMPLOYER,
      ]);
    });

    test("returns a negative base", async () => {
      const contribution = await insertStatutoryContribution({ base: -50000n });

      expect(await findOf(contribution.id)).toMatchObject({ base: -50000n });
    });
  });

  describe("organization", () => {
    test("returns an organization contribution with its contribution and rate", async () => {
      const rate = await insertOrganizationContributionRate();
      const contribution = await insertOrganizationContribution({
        organizationContributionRateId: rate.id,
      });

      expect(await findOf(contribution.id)).toEqual({
        type: PayslipContributionType.ORGANIZATION,
        id: contribution.id,
        organizationId,
        payslipId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        payer: PayslipContributionPayer.EMPLOYEE,
        amountMethod: null,
        rate: rate.rate,
        base: 700000n,
        amount: contribution.amount,
        createdAt: contribution.createdAt,
        updatedAt: contribution.updatedAt,
        version: contribution.version,
      });
    });
  });

  describe("individual", () => {
    test("returns an individual contribution with its contribution, no rate and no base", async () => {
      const amount = await insertIndividualContributionAmount();
      const contribution = await insertIndividualContribution({
        individualContributionAmountId: amount.id,
      });

      expect(await findOf(contribution.id)).toEqual({
        type: PayslipContributionType.INDIVIDUAL,
        id: contribution.id,
        organizationId,
        payslipId,
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        payer: PayslipContributionPayer.EMPLOYER,
        amountMethod: ContributionAmountMethod.CALCULATED,
        rate: null,
        base: null,
        amount: contribution.amount,
        createdAt: contribution.createdAt,
        updatedAt: contribution.updatedAt,
        version: contribution.version,
      });
    });

    test("returns a manual amount and its method", async () => {
      const amount = await insertIndividualContributionAmount();
      const contribution = await insertIndividualContribution({
        individualContributionAmountId: amount.id,
        amountMethod: ContributionAmountMethod.MANUAL,
        amount: -12000n,
      });

      expect(await findOf(contribution.id)).toMatchObject({
        amountMethod: ContributionAmountMethod.MANUAL,
        amount: contribution.amount,
      });
    });
  });

  describe("admin cost", () => {
    test("returns the admin costs with their contribution and rate", async () => {
      const rate = await insertAdminCostRate();
      const contribution = await insertAdminCosts({ statutoryAdminCostRateId: rate.id });

      expect(await findOf(contribution.id)).toEqual({
        type: PayslipContributionType.ADMIN_COST,
        id: contribution.id,
        organizationId,
        payslipId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        payer: PayslipContributionPayer.EMPLOYER,
        amountMethod: null,
        rate: rate.rate,
        base: 100000n,
        amount: contribution.amount,
        createdAt: contribution.createdAt,
        updatedAt: contribution.updatedAt,
        version: contribution.version,
      });
    });

    test("keeps the admin costs apart from the statutory contribution of the same contribution", async () => {
      const rate = await insertAdminCostRate();
      await insertStatutoryContribution();
      await insertAdminCosts({ statutoryAdminCostRateId: rate.id });

      const rows = await listOf(payslipId);

      expect(rows).toHaveLength(2);
      expect(rows).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            type: PayslipContributionType.ADMIN_COST,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
          }),
          expect.objectContaining({
            type: PayslipContributionType.STATUTORY,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
          }),
        ]),
      );
    });
  });

  describe("payslip", () => {
    test("returns the contributions of the four types of a payslip", async () => {
      const inserted = await insertAllTypes();

      const rows = await listOf(payslipId);

      expect(rows.map(({ id }) => id).toSorted()).toEqual(inserted.map(({ id }) => id).toSorted());
      expect(rows.map(({ type }) => type).toSorted()).toEqual(
        [
          PayslipContributionType.ADMIN_COST,
          PayslipContributionType.INDIVIDUAL,
          PayslipContributionType.ORGANIZATION,
          PayslipContributionType.STATUTORY,
        ].toSorted(),
      );
    });

    test("returns nothing for a payslip without contributions", async () => {
      expect(await listOf(payslipId)).toEqual([]);
    });

    test("returns only the contributions of the payslip", async () => {
      await insertStatutoryContribution();
      const otherPayslipId = await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2026-02-01"),
        endOn: new Date("2026-02-28"),
      });
      const other = await insertStatutoryContribution({ payslipId: otherPayslipId });

      const rows = await listOf(otherPayslipId);

      expect(rows.map(({ id }) => id)).toEqual([other.id]);
    });

    test("drops the contributions of a deleted payslip", async () => {
      await insertAllTypes();

      await db.execute(sql`DELETE FROM payroll.payslips WHERE id = ${payslipId}`);

      expect(await listOf(payslipId)).toEqual([]);
    });
  });

  describe("row-level security", () => {
    test.each([MembershipRole.ADMIN, MembershipRole.ACCOUNTANT, MembershipRole.REVIEWER])(
      "returns the contributions to a member with the %s role",
      async (role) => {
        const inserted = await insertAllTypes();
        await db.insert(memberships).values({ organizationId, userId: TEST_OTHER_USER_ID, role });

        const rows = await listAs({
          userId: TEST_OTHER_USER_ID,
          where: eq(payslipContributions.payslipId, payslipId),
        });

        expect(rows.map(({ id }) => id).toSorted()).toEqual(
          inserted.map(({ id }) => id).toSorted(),
        );
      },
    );

    test("returns nothing to a former member", async () => {
      await insertAllTypes();
      await db
        .insert(memberships)
        .values({ organizationId, userId: TEST_OTHER_USER_ID, role: MembershipRole.REVIEWER });
      await db
        .delete(memberships)
        .where(
          and(
            eq(memberships.organizationId, organizationId),
            eq(memberships.userId, TEST_OTHER_USER_ID),
          ),
        );

      const rows = await listAs({
        userId: TEST_OTHER_USER_ID,
        where: eq(payslipContributions.payslipId, payslipId),
      });

      expect(rows).toEqual([]);
    });

    test("returns to a member only the contributions of their organizations", async () => {
      await insertAllTypes();
      const otherOrganizationId = await createOrganization(db);
      await db.insert(memberships).values({
        organizationId: otherOrganizationId,
        userId: TEST_OTHER_USER_ID,
        role: MembershipRole.ADMIN,
      });

      const rows = await listAs({ userId: TEST_OTHER_USER_ID, where: sql`true` });

      expect(rows.filter((row) => row.organizationId === organizationId)).toEqual([]);
    });

    test("returns the contributions of every organization of the user", async () => {
      const inserted = await insertAllTypes();

      const rows = await listAs({ userId: TEST_USER_ID, where: sql`true` });

      expect(rows.map(({ id }) => id)).toEqual(
        expect.arrayContaining(inserted.map(({ id }) => id)),
      );
    });
  });

  describe("access", () => {
    test("returns nothing to a user outside the organization", async () => {
      await insertAllTypes();

      const rows = await listAs({
        userId: TEST_OTHER_USER_ID,
        where: eq(payslipContributions.organizationId, organizationId),
      });

      expect(rows).toEqual([]);
    });

    test("returns nothing without a current user", async () => {
      await insertAllTypes();

      const rows = await db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
        return tx
          .select()
          .from(payslipContributions)
          .where(eq(payslipContributions.organizationId, organizationId));
      });

      expect(rows).toEqual([]);
    });

    test("returns nothing of a locked organization", async () => {
      await insertAllTypes();
      await db
        .update(subscriptions)
        .set({ status: SubscriptionStatus.INACTIVE })
        .where(eq(subscriptions.organizationId, organizationId));

      expect(await listOf(payslipId)).toEqual([]);
    });

    test("rejects writes", async () => {
      const error = await db
        .transaction(async (tx) => {
          await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
          await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
          return tx.execute(sql`UPDATE payroll.payslip_contributions SET amount = 0`);
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot update view");
    });

    test("rejects deletes", async () => {
      const error = await db
        .transaction(async (tx) => {
          await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
          await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
          return tx.execute(sql`DELETE FROM payroll.payslip_contributions`);
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot delete from view");
    });
  });
});
