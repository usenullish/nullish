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
  PayslipLineContributionType,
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
  payslipLines,
  payslipOrganizationContributions,
  payslipStatutoryAdminCosts,
  payslipStatutoryContributions,
  resetDb,
  seedUsers,
  statutoryAdminCostRates,
  statutoryContributionRates,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  wageTypeByCode,
} from "./_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const payslipLinesContributions =
  DbView.Payroll.PayslipLinesContributions.PayslipLinesContributionsView;
const subscriptions = DbSchema.Subscription.Subscriptions.SubscriptionsSchema;

const listAs = ({ userId, where }: { userId: string; where: SQL }) =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    return tx.select().from(payslipLinesContributions).where(where);
  });

describe("payroll.payslip_lines_contributions", () => {
  let organizationId: string;
  let employmentId: string;
  let payslipId: string;
  let wageTypeId: string;
  let statutoryRate: typeof statutoryContributionRates.$inferSelect;

  const listOf = (id: string) =>
    listAs({ userId: TEST_USER_ID, where: eq(payslipLinesContributions.payslipId, id) });

  const findOf = async (id: string) => {
    const rows = await listAs({
      userId: TEST_USER_ID,
      where: eq(payslipLinesContributions.id, id),
    });
    expect(rows).toHaveLength(1);
    const [row] = rows;
    return row;
  };

  const insertLine = async (values: Partial<typeof payslipLines.$inferInsert> = {}) => {
    const [row] = await db
      .insert(payslipLines)
      .values({
        organizationId,
        payslipId,
        wageTypeId,
        quantity: 1,
        unitPrice: 700000n,
        ...values,
      })
      .returning();
    assertNonNullish(row);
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

  const insertOrganizationContribution = async () => {
    const [rate] = await db
      .insert(organizationContributionRates)
      .values({
        organizationId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYEE,
        rate: 1.05,
      })
      .returning();
    assertNonNullish(rate);

    const [row] = await db
      .insert(payslipOrganizationContributions)
      .values({
        organizationId,
        payslipId,
        organizationContributionRateId: rate.id,
        payer: PayslipContributionPayer.EMPLOYEE,
        base: 700000n,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertIndividualContribution = async () => {
    const [amount] = await db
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
    assertNonNullish(amount);

    const [row] = await db
      .insert(payslipIndividualContributions)
      .values({
        organizationId,
        payslipId,
        individualContributionAmountId: amount.id,
        payer: PayslipContributionPayer.EMPLOYER,
        amountMethod: ContributionAmountMethod.CALCULATED,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertAdminCosts = async () => {
    const [rate] = await db
      .insert(statutoryAdminCostRates)
      .values({
        organizationId,
        contribution: StatutoryAdminCostContribution.SOCIAL_SECURITY,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
      })
      .returning();
    assertNonNullish(rate);

    const [row] = await db
      .insert(payslipStatutoryAdminCosts)
      .values({
        organizationId,
        payslipId,
        statutoryAdminCostRateId: rate.id,
        payer: PayslipContributionPayer.EMPLOYER,
        base: 100000n,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertAll = async () => {
    const line = await insertLine();
    const contributions = await Promise.all([
      insertStatutoryContribution(),
      insertOrganizationContribution(),
      insertIndividualContribution(),
      insertAdminCosts(),
    ]);
    return [line, ...contributions];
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
    ({ id: wageTypeId } = await wageTypeByCode(db, organizationId, "1000"));
  });

  describe("lines", () => {
    test("returns a line with its wage type, quantity and unit price, and no contribution", async () => {
      const line = await insertLine();

      expect(await findOf(line.id)).toEqual({
        type: PayslipLineContributionType.LINE,
        id: line.id,
        organizationId,
        payslipId,
        wageTypeId,
        quantity: line.quantity,
        unitPrice: 700000n,
        contributionType: null,
        contribution: null,
        payer: null,
        amountMethod: null,
        rate: null,
        base: null,
        amount: line.amount,
        createdAt: line.createdAt,
        updatedAt: line.updatedAt,
        version: line.version,
      });
    });

    test("returns a negative unit price", async () => {
      const line = await insertLine({ unitPrice: -50000n });

      expect(await findOf(line.id)).toMatchObject({ unitPrice: -50000n, amount: line.amount });
    });
  });

  describe("contributions", () => {
    test("returns a statutory contribution with its contribution and rate, and no line", async () => {
      const contribution = await insertStatutoryContribution();

      expect(await findOf(contribution.id)).toEqual({
        type: PayslipLineContributionType.CONTRIBUTION,
        id: contribution.id,
        organizationId,
        payslipId,
        wageTypeId: null,
        quantity: null,
        unitPrice: null,
        contributionType: PayslipContributionType.STATUTORY,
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

    test("returns an organization contribution", async () => {
      const contribution = await insertOrganizationContribution();

      expect(await findOf(contribution.id)).toMatchObject({
        type: PayslipLineContributionType.CONTRIBUTION,
        contributionType: PayslipContributionType.ORGANIZATION,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        payer: PayslipContributionPayer.EMPLOYEE,
        base: 700000n,
      });
    });

    test("returns an individual contribution with its amount method, no rate and no base", async () => {
      const contribution = await insertIndividualContribution();

      expect(await findOf(contribution.id)).toMatchObject({
        type: PayslipLineContributionType.CONTRIBUTION,
        contributionType: PayslipContributionType.INDIVIDUAL,
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        payer: PayslipContributionPayer.EMPLOYER,
        amountMethod: ContributionAmountMethod.CALCULATED,
        rate: null,
        base: null,
        amount: contribution.amount,
      });
    });

    test("returns the admin costs", async () => {
      const contribution = await insertAdminCosts();

      expect(await findOf(contribution.id)).toMatchObject({
        type: PayslipLineContributionType.CONTRIBUTION,
        contributionType: PayslipContributionType.ADMIN_COST,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        payer: PayslipContributionPayer.EMPLOYER,
        base: 100000n,
      });
    });
  });

  describe("payslip", () => {
    test("returns the lines and the contributions of a payslip", async () => {
      const inserted = await insertAll();

      const rows = await listOf(payslipId);

      expect(rows.map(({ id }) => id).toSorted()).toEqual(inserted.map(({ id }) => id).toSorted());
      expect(rows.map(({ type }) => type).toSorted()).toEqual(
        [
          PayslipLineContributionType.CONTRIBUTION,
          PayslipLineContributionType.CONTRIBUTION,
          PayslipLineContributionType.CONTRIBUTION,
          PayslipLineContributionType.CONTRIBUTION,
          PayslipLineContributionType.LINE,
        ].toSorted(),
      );
      expect(rows.map(({ contributionType }) => contributionType)).toEqual(
        expect.arrayContaining([
          null,
          PayslipContributionType.STATUTORY,
          PayslipContributionType.ORGANIZATION,
          PayslipContributionType.INDIVIDUAL,
          PayslipContributionType.ADMIN_COST,
        ]),
      );
    });

    test("returns only the lines of a payslip without contributions", async () => {
      const line = await insertLine();

      expect((await listOf(payslipId)).map(({ id }) => id)).toEqual([line.id]);
    });

    test("returns only the contributions of a payslip without lines", async () => {
      const contribution = await insertStatutoryContribution();

      expect((await listOf(payslipId)).map(({ id }) => id)).toEqual([contribution.id]);
    });

    test("returns nothing for an empty payslip", async () => {
      expect(await listOf(payslipId)).toEqual([]);
    });

    test("returns only the rows of the payslip", async () => {
      await insertLine();
      await insertStatutoryContribution();
      const otherPayslipId = await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2026-02-01"),
        endOn: new Date("2026-02-28"),
      });
      const otherLine = await insertLine({ payslipId: otherPayslipId });
      const otherContribution = await insertStatutoryContribution({ payslipId: otherPayslipId });

      const rows = await listOf(otherPayslipId);

      expect(rows.map(({ id }) => id).toSorted()).toEqual(
        [otherLine.id, otherContribution.id].toSorted(),
      );
    });

    test("drops the rows of a deleted payslip", async () => {
      await insertAll();

      await db.execute(sql`DELETE FROM payroll.payslips WHERE id = ${payslipId}`);

      expect(await listOf(payslipId)).toEqual([]);
    });
  });

  describe("row-level security", () => {
    test.each([MembershipRole.ADMIN, MembershipRole.ACCOUNTANT, MembershipRole.REVIEWER])(
      "returns the rows to a member with the %s role",
      async (role) => {
        const inserted = await insertAll();
        await db.insert(memberships).values({ organizationId, userId: TEST_OTHER_USER_ID, role });

        const rows = await listAs({
          userId: TEST_OTHER_USER_ID,
          where: eq(payslipLinesContributions.payslipId, payslipId),
        });

        expect(rows.map(({ id }) => id).toSorted()).toEqual(
          inserted.map(({ id }) => id).toSorted(),
        );
      },
    );

    test("returns nothing to a former member", async () => {
      await insertAll();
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
        where: eq(payslipLinesContributions.payslipId, payslipId),
      });

      expect(rows).toEqual([]);
    });

    test("returns to a member only the rows of their organizations", async () => {
      await insertAll();
      const otherOrganizationId = await createOrganization(db);
      await db.insert(memberships).values({
        organizationId: otherOrganizationId,
        userId: TEST_OTHER_USER_ID,
        role: MembershipRole.ADMIN,
      });

      const rows = await listAs({ userId: TEST_OTHER_USER_ID, where: sql`true` });

      expect(rows.filter((row) => row.organizationId === organizationId)).toEqual([]);
    });

    test("returns the rows of every organization of the user", async () => {
      const inserted = await insertAll();

      const rows = await listAs({ userId: TEST_USER_ID, where: sql`true` });

      expect(rows.map(({ id }) => id)).toEqual(
        expect.arrayContaining(inserted.map(({ id }) => id)),
      );
    });
  });

  describe("access", () => {
    test("returns nothing to a user outside the organization", async () => {
      await insertAll();

      const rows = await listAs({
        userId: TEST_OTHER_USER_ID,
        where: eq(payslipLinesContributions.organizationId, organizationId),
      });

      expect(rows).toEqual([]);
    });

    test("returns nothing without a current user", async () => {
      await insertAll();

      const rows = await db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
        return tx
          .select()
          .from(payslipLinesContributions)
          .where(eq(payslipLinesContributions.organizationId, organizationId));
      });

      expect(rows).toEqual([]);
    });

    test("returns nothing of a locked organization", async () => {
      await insertAll();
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
          return tx.execute(sql`UPDATE payroll.payslip_lines_contributions SET amount = 0`);
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot update view");
    });

    test("rejects deletes", async () => {
      const error = await db
        .transaction(async (tx) => {
          await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
          await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
          return tx.execute(sql`DELETE FROM payroll.payslip_lines_contributions`);
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot delete from view");
    });
  });
});
