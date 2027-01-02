import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import {
  ContributionPayer,
  EmploymentAggregateContribution,
  LegalSex,
  OrganizationContribution,
  PayslipContributionPayer,
  PayslipStatus,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployment,
  createOrganization,
  createPayslip,
  employees,
  employeeValues,
  employmentAggregates,
  organizationContributionRates,
  payslipOrganizationContributions,
  payslips,
  payslipStatutoryContributions,
  resetDb,
  seedUsers,
  statutoryContributionRates,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const asUser = <T>({
  userId,
  fn,
}: {
  userId: string;
  fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>;
}): Promise<T> =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    await tx.execute(sql`SELECT auth.set_current_caller('user')`);
    return await fn(tx);
  });

const JANUARY = { startOn: new Date("2026-01-01"), endOn: new Date("2026-01-31") };
const FEBRUARY = { startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") };
const MARCH = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };
const APRIL = { startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") };
const JANUARY_NEXT_YEAR = { startOn: new Date("2027-01-01"), endOn: new Date("2027-01-31") };

const BOTH_PAYERS = [PayslipContributionPayer.EMPLOYEE, PayslipContributionPayer.EMPLOYER];

describe("employment aggregates", () => {
  let organizationId: string;
  let employmentId: string;

  const hire = async ({ bornOn = "1990-01-01" }: { bornOn?: string } = {}) => {
    const [row] = await db
      .insert(employees)
      .values({
        ...employeeValues(organizationId),
        legalSex: LegalSex.MALE,
        bornOn: new Date(bornOn),
      })
      .returning();
    assertNonNullish(row);
    return await createEmployment(db, organizationId, row.id);
  };

  const addStatutoryContribution = async ({
    payslipId,
    contribution = StatutoryContribution.SOCIAL_SECURITY,
    base,
    payers = BOTH_PAYERS,
  }: {
    payslipId: string;
    contribution?: StatutoryContribution;
    base: bigint;
    payers?: PayslipContributionPayer[];
  }) => {
    const [rate] = await db
      .select()
      .from(statutoryContributionRates)
      .where(eq(statutoryContributionRates.contribution, contribution));
    assertNonNullish(rate);

    await db.insert(payslipStatutoryContributions).values(
      payers.map((payer) => ({
        organizationId,
        payslipId,
        statutoryContributionRateId: rate.id,
        payer,
        base,
      })),
    );
  };

  const createRate = async ({
    contribution,
    code = null,
    payer = ContributionPayer.EMPLOYEE_AND_EMPLOYER,
    rate: percentage = 1,
  }: {
    contribution: OrganizationContribution;
    code?: Nullable<string>;
    payer?: ContributionPayer;
    rate?: number;
  }) => {
    const [rate] = await db
      .insert(organizationContributionRates)
      .values({
        organizationId,
        contribution,
        code,
        startOn: new Date("2026-01-01"),
        payer,
        rate: percentage,
      })
      .returning();
    assertNonNullish(rate);
    return rate.id;
  };

  const addOrganizationContribution = async ({
    payslipId,
    rateId,
    base,
    payers = BOTH_PAYERS,
  }: {
    payslipId: string;
    rateId: string;
    base: bigint;
    payers?: PayslipContributionPayer[];
  }) => {
    await db.insert(payslipOrganizationContributions).values(
      payers.map((payer) => ({
        organizationId,
        payslipId,
        organizationContributionRateId: rateId,
        payer,
        base,
      })),
    );
  };

  const setStatus = async ({ payslipId, status }: { payslipId: string; status: PayslipStatus }) => {
    await asUser({
      userId: TEST_USER_ID,
      fn: (tx) => tx.update(payslips).set({ status }).where(eq(payslips.id, payslipId)),
    });
  };

  const issue = (payslipId: string) => setStatus({ payslipId, status: PayslipStatus.ISSUED });

  const issueWithSocialSecurity = async ({
    base,
    ...dates
  }: {
    base: bigint;
    startOn: Date;
    endOn: Date;
  }) => {
    const payslipId = await createPayslip(db, organizationId, employmentId, dates);
    await addStatutoryContribution({ payslipId, base });
    await issue(payslipId);
    return payslipId;
  };

  const listAggregates = async (id: string = employmentId) =>
    await db
      .select({
        year: employmentAggregates.year,
        afterRetirement: employmentAggregates.afterRetirement,
        contribution: employmentAggregates.contribution,
        code: employmentAggregates.code,
        base: employmentAggregates.base,
        amount: employmentAggregates.amount,
      })
      .from(employmentAggregates)
      .where(eq(employmentAggregates.employmentId, id))
      .orderBy(
        employmentAggregates.year,
        employmentAggregates.afterRetirement,
        employmentAggregates.contribution,
        employmentAggregates.code,
      );

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    employmentId = await hire();
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("status", () => {
    test("ignores a draft payslip", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId, JANUARY);
      await addStatutoryContribution({ payslipId, base: 700000n });

      expect(await listAggregates()).toEqual([]);
    });

    test("adds the base once and the amounts of the employee and the employer once issued", async () => {
      const contribution = OrganizationContribution.FAMILY_ALLOWANCE;
      const rateId = await createRate({ contribution });
      const payslipId = await createPayslip(db, organizationId, employmentId, JANUARY);
      await addOrganizationContribution({ payslipId, rateId, base: 700000n });
      await issue(payslipId);

      expect(await listAggregates()).toEqual([
        {
          year: 2026,
          afterRetirement: false,
          contribution,
          code: null,
          base: 700000n,
          amount: 14000n,
        },
      ]);
    });

    test("adds the base once when the employee and the employer have their own rate", async () => {
      const contribution = OrganizationContribution.SICKNESS_INSURANCE;
      const employeeRateId = await createRate({
        contribution,
        code: "A1",
        payer: ContributionPayer.EMPLOYEE,
        rate: 1,
      });
      const employerRateId = await createRate({
        contribution,
        code: "A1",
        payer: ContributionPayer.EMPLOYER,
        rate: 2,
      });
      const payslipId = await createPayslip(db, organizationId, employmentId, JANUARY);
      await addOrganizationContribution({
        payslipId,
        rateId: employeeRateId,
        base: 500000n,
        payers: [PayslipContributionPayer.EMPLOYEE],
      });
      await addOrganizationContribution({
        payslipId,
        rateId: employerRateId,
        base: 500000n,
        payers: [PayslipContributionPayer.EMPLOYER],
      });
      await issue(payslipId);

      expect(await listAggregates()).toMatchObject([
        { contribution, code: "A1", base: 500000n, amount: 15000n },
      ]);
    });

    test("does not add a payslip a second time when it is paid", async () => {
      const payslipId = await issueWithSocialSecurity({ ...JANUARY, base: 700000n });
      await setStatus({ payslipId, status: PayslipStatus.PAID });

      expect(await listAggregates()).toMatchObject([{ base: 700000n }]);
    });

    test("adds nothing for a payslip without contributions", async () => {
      await issue(await createPayslip(db, organizationId, employmentId, JANUARY));

      expect(await listAggregates()).toEqual([]);
    });
  });

  describe("sums", () => {
    test("sums the payslips of the year", async () => {
      await issueWithSocialSecurity({ ...JANUARY, base: 700000n });
      await issueWithSocialSecurity({ ...FEBRUARY, base: 650000n });

      expect(await listAggregates()).toMatchObject([{ year: 2026, base: 1350000n }]);
    });

    test("sums the amounts of the year", async () => {
      const rateId = await createRate({ contribution: OrganizationContribution.FAMILY_ALLOWANCE });

      const january = await createPayslip(db, organizationId, employmentId, JANUARY);
      await addOrganizationContribution({ payslipId: january, rateId, base: 700000n });
      await issue(january);

      const february = await createPayslip(db, organizationId, employmentId, FEBRUARY);
      await addOrganizationContribution({ payslipId: february, rateId, base: 650000n });
      await issue(february);

      expect(await listAggregates()).toMatchObject([{ base: 1350000n, amount: 27000n }]);
    });

    test("subtracts a negative base", async () => {
      await issueWithSocialSecurity({ ...JANUARY, base: 700000n });
      await issueWithSocialSecurity({ ...FEBRUARY, base: -100000n });

      expect(await listAggregates()).toMatchObject([{ base: 600000n }]);
    });

    test("keeps the years apart", async () => {
      await issueWithSocialSecurity({ ...JANUARY, base: 700000n });
      await issueWithSocialSecurity({ ...JANUARY_NEXT_YEAR, base: 720000n });

      expect(await listAggregates()).toMatchObject([
        { year: 2026, base: 700000n },
        { year: 2027, base: 720000n },
      ]);
    });

    test("keeps the employments apart", async () => {
      const otherEmploymentId = await hire();

      await issueWithSocialSecurity({ ...JANUARY, base: 700000n });

      const payslipId = await createPayslip(db, organizationId, otherEmploymentId, JANUARY);
      await addStatutoryContribution({ payslipId, base: 300000n });
      await issue(payslipId);

      expect(await listAggregates()).toMatchObject([{ base: 700000n }]);
      expect(await listAggregates(otherEmploymentId)).toMatchObject([{ base: 300000n }]);
    });

    test("keeps the contributions apart", async () => {
      const rateId = await createRate({ contribution: OrganizationContribution.FAMILY_ALLOWANCE });
      const payslipId = await createPayslip(db, organizationId, employmentId, JANUARY);
      await addStatutoryContribution({ payslipId, base: 1500000n });
      await addStatutoryContribution({
        payslipId,
        contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        base: 1235000n,
      });
      await addOrganizationContribution({ payslipId, rateId, base: 1500000n });
      await issue(payslipId);

      const rows = await listAggregates();

      expect(rows).toHaveLength(3);
      expect(
        Object.fromEntries(rows.map(({ contribution, base }) => [contribution, base])),
      ).toEqual({
        [EmploymentAggregateContribution.SOCIAL_SECURITY]: 1500000n,
        [EmploymentAggregateContribution.UNEMPLOYMENT_INSURANCE]: 1235000n,
        [EmploymentAggregateContribution.FAMILY_ALLOWANCE]: 1500000n,
      });
    });

    test("keeps the codes of a contribution apart", async () => {
      const contribution = OrganizationContribution.SICKNESS_INSURANCE;
      const a1 = await createRate({ contribution, code: "A1" });
      const b1 = await createRate({ contribution, code: "B1" });

      const january = await createPayslip(db, organizationId, employmentId, JANUARY);
      await addOrganizationContribution({ payslipId: january, rateId: a1, base: 700000n });
      await issue(january);

      const february = await createPayslip(db, organizationId, employmentId, FEBRUARY);
      await addOrganizationContribution({ payslipId: february, rateId: b1, base: 650000n });
      await issue(february);

      expect(await listAggregates()).toMatchObject([
        { contribution, code: "A1", base: 700000n },
        { contribution, code: "B1", base: 650000n },
      ]);
    });

    test("converts a payslip in another currency to the base currency", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId, {
        ...JANUARY,
        currency: "EUR",
        exchangeRate: 0.93,
      });
      const rateId = await createRate({ contribution: OrganizationContribution.FAMILY_ALLOWANCE });
      await addOrganizationContribution({ payslipId, rateId, base: 500000n });
      await issue(payslipId);

      expect(await listAggregates()).toMatchObject([{ base: 465000n, amount: 9300n }]);
    });

    test("converts a currency without decimals to the base currency", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId, {
        ...JANUARY,
        currency: "JPY",
        exchangeRate: 0.0055,
      });
      await addStatutoryContribution({ payslipId, base: 1000000n });
      await issue(payslipId);

      expect(await listAggregates()).toMatchObject([{ base: 550000n }]);
    });
  });

  describe("retirement", () => {
    beforeEach(async () => {
      employmentId = await hire({ bornOn: "1961-03-15" });
    });

    test("counts the month the employee retires as before the retirement", async () => {
      await issueWithSocialSecurity({ ...MARCH, base: 700000n });

      expect(await listAggregates()).toMatchObject([{ afterRetirement: false, base: 700000n }]);
    });

    test("splits the year from the month after the employee retires", async () => {
      await issueWithSocialSecurity({ ...FEBRUARY, base: 700000n });
      await issueWithSocialSecurity({ ...MARCH, base: 700000n });
      await issueWithSocialSecurity({ ...APRIL, base: 560000n });

      expect(await listAggregates()).toMatchObject([
        { year: 2026, afterRetirement: false, base: 1400000n },
        { year: 2026, afterRetirement: true, base: 560000n },
      ]);
    });
  });

  describe("unknown retirement date", () => {
    beforeEach(async () => {
      employmentId = await hire({ bornOn: "1880-01-01" });
    });

    test("rejects issuing the payslip", async () => {
      const error = await issueWithSocialSecurity({ ...JANUARY, base: 700000n }).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain("Retirement date not found");
      expect(await listAggregates()).toEqual([]);
    });
  });

  describe("permissions", () => {
    const listAs = (userId: string) =>
      asUser({
        userId,
        fn: (tx) =>
          tx
            .select()
            .from(employmentAggregates)
            .where(eq(employmentAggregates.employmentId, employmentId)),
      });

    beforeEach(async () => {
      await issueWithSocialSecurity({ ...JANUARY, base: 700000n });
    });

    test("lets a member read the aggregates of their organization", async () => {
      expect(await listAs(TEST_USER_ID)).toHaveLength(1);
    });

    test("hides the aggregates from a user who is not a member", async () => {
      expect(await listAs(TEST_OTHER_USER_ID)).toHaveLength(0);
    });

    test("rejects a member inserting aggregates", async () => {
      const error = await asUser({
        userId: TEST_USER_ID,
        fn: (tx) =>
          tx.insert(employmentAggregates).values({
            organizationId,
            employmentId,
            year: 2025,
            afterRetirement: false,
            contribution: EmploymentAggregateContribution.SOCIAL_SECURITY,
          }),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("permission denied");
    });

    test("rejects a member updating aggregates", async () => {
      const error = await asUser({
        userId: TEST_USER_ID,
        fn: (tx) =>
          tx
            .update(employmentAggregates)
            .set({ base: 1n })
            .where(eq(employmentAggregates.employmentId, employmentId)),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("permission denied");
    });

    test("rejects a member deleting aggregates", async () => {
      const error = await asUser({
        userId: TEST_USER_ID,
        fn: (tx) =>
          tx
            .delete(employmentAggregates)
            .where(eq(employmentAggregates.employmentId, employmentId)),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("permission denied");
    });
  });
});
