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
  PayslipStatus,
  SalaryCertificateBox,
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
  payslips,
  payslipStatutoryAdminCosts,
  payslipStatutoryContributions,
  resetDb,
  salaryCertificates,
  seedUsers,
  statutoryAdminCostRates,
  statutoryContributionRates,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  wageTypeByCode,
} from "./_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const salaryCertificateBoxes = DbView.Payroll.SalaryCertificateBoxes.SalaryCertificateBoxesView;
const subscriptions = DbSchema.Subscription.Subscriptions.SubscriptionsSchema;

const listAs = ({ userId, where }: { userId: string; where: SQL }) =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    return tx.select().from(salaryCertificateBoxes).where(where);
  });

const JANUARY = { startOn: new Date("2026-01-01"), endOn: new Date("2026-01-31") };
const FEBRUARY = { startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") };
const JANUARY_NEXT_YEAR = { startOn: new Date("2027-01-01"), endOn: new Date("2027-01-31") };

describe("payroll.salary_certificate_boxes", () => {
  let organizationId: string;
  let employeeId: string;
  let employmentId: string;
  let payslipId: string;

  const createJanuaryPayslip = () => createPayslip(db, organizationId, employmentId, JANUARY);

  const insertLine = async ({
    code,
    unitPrice = 700000n,
    quantity = 1,
    linePayslipId = payslipId,
  }: {
    code: string;
    unitPrice?: bigint;
    quantity?: number;
    linePayslipId?: string;
  }) => {
    const { id: wageTypeId } = await wageTypeByCode(db, organizationId, code);
    const [row] = await db
      .insert(payslipLines)
      .values({ organizationId, payslipId: linePayslipId, wageTypeId, quantity, unitPrice })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertStatutoryContribution = async ({
    contribution,
    payer = PayslipContributionPayer.EMPLOYEE,
  }: {
    contribution: StatutoryContribution;
    payer?: PayslipContributionPayer;
  }) => {
    const [rate] = await db
      .select()
      .from(statutoryContributionRates)
      .where(eq(statutoryContributionRates.contribution, contribution));
    assertNonNullish(rate);

    const [row] = await db
      .insert(payslipStatutoryContributions)
      .values({
        organizationId,
        payslipId,
        statutoryContributionRateId: rate.id,
        payer,
        base: 700000n,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertOrganizationContribution = async (contribution: OrganizationContribution) => {
    const [rate] = await db
      .insert(organizationContributionRates)
      .values({
        organizationId,
        contribution,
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

  const insertIndividualContribution = async (payer: PayslipContributionPayer) => {
    const [amount] = await db
      .insert(individualContributionAmounts)
      .values({
        organizationId,
        employmentId,
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        startOn: new Date("2026-01-01"),
        payer:
          payer === PayslipContributionPayer.EMPLOYEE
            ? ContributionPayer.EMPLOYEE
            : ContributionPayer.EMPLOYER,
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
        payer,
        amountMethod: ContributionAmountMethod.CALCULATED,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const insertAdminCosts = async (payer: PayslipContributionPayer) => {
    const [rate] = await db
      .insert(statutoryAdminCostRates)
      .values({
        organizationId,
        contribution: StatutoryAdminCostContribution.SOCIAL_SECURITY,
        startOn: new Date("2026-01-01"),
        payer:
          payer === PayslipContributionPayer.EMPLOYEE
            ? ContributionPayer.EMPLOYEE
            : ContributionPayer.EMPLOYER,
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
        payer,
        base: 100000n,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const issue = (id: string = payslipId) =>
    db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, id));

  const pay = (id: string = payslipId) =>
    db.update(payslips).set({ status: PayslipStatus.PAID }).where(eq(payslips.id, id));

  const certificateIdOf = async ({
    year = 2026,
    certificateEmployeeId = employeeId,
  }: { year?: number; certificateEmployeeId?: string } = {}) => {
    const [row] = await db
      .select({ id: salaryCertificates.id })
      .from(salaryCertificates)
      .where(
        and(
          eq(salaryCertificates.employeeId, certificateEmployeeId),
          eq(salaryCertificates.year, year),
        ),
      );
    assertNonNullish(row);
    return row.id;
  };

  const boxesOf = async (salaryCertificateId: string, userId: string = TEST_USER_ID) => {
    const rows = await listAs({
      userId,
      where: eq(salaryCertificateBoxes.salaryCertificateId, salaryCertificateId),
    });
    return rows
      .map(({ box, amount }) => ({ box, amount }))
      .toSorted((a, b) => (a.box ?? "").localeCompare(b.box ?? ""));
  };

  const boxesOfYear = async (year = 2026) => boxesOf(await certificateIdOf({ year }));

  const wageTypesOf = async (box: SalaryCertificateBox) => {
    const [row] = await listAs({
      userId: TEST_USER_ID,
      where: and(
        eq(salaryCertificateBoxes.salaryCertificateId, await certificateIdOf()),
        eq(salaryCertificateBoxes.box, box),
      )!,
    });
    assertNonNullish(row);
    return row.wageTypes.toSorted((a, b) => a.code.localeCompare(b.code));
  };

  const issueWithSalary = async () => {
    const line = await insertLine({ code: "1000" });
    await issue();
    return line;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    employeeId = await createEmployee(db, organizationId);
    employmentId = await createEmployment(db, organizationId, employeeId);
    payslipId = await createJanuaryPayslip();
  });

  describe("lines", () => {
    test("returns a line in the box of its wage type", async () => {
      const line = await issueWithSalary();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: line.amount },
      ]);
    });

    test("returns the certificate, the organization and the wage types of the box", async () => {
      await issueWithSalary();
      const salaryCertificateId = await certificateIdOf();

      const rows = await listAs({
        userId: TEST_USER_ID,
        where: eq(salaryCertificateBoxes.salaryCertificateId, salaryCertificateId),
      });

      expect(rows).toEqual([
        {
          salaryCertificateId,
          organizationId,
          box: SalaryCertificateBox.BOX_1,
          amount: 700000n,
          wageTypes: [{ code: "1000", name: null }],
        },
      ]);
    });

    test("returns each wage type of the box once", async () => {
      await insertLine({ code: "1000" });
      await insertLine({ code: "1000", unitPrice: 50000n });
      await insertLine({ code: "2030", unitPrice: 120000n });
      await insertLine({ code: "6070", unitPrice: 25000n });
      await issue();

      expect(await wageTypesOf(SalaryCertificateBox.BOX_1)).toEqual([
        { code: "1000", name: null },
        { code: "2030", name: null },
      ]);
      expect(await wageTypesOf(SalaryCertificateBox.BOX_13_2_3)).toEqual([
        { code: "6070", name: null },
      ]);
    });

    test("returns the name given to a wage type", async () => {
      await issueWithSalary();
      const { id: wageTypeId } = await wageTypeByCode(db, organizationId, "1000");
      await db.execute(
        sql`UPDATE payroll.wage_types SET name = 'Base salary' WHERE id = ${wageTypeId}`,
      );

      expect(await wageTypesOf(SalaryCertificateBox.BOX_1)).toEqual([
        { code: "1000", name: "Base salary" },
      ]);
    });

    test("sums the lines of the same box", async () => {
      const salary = await insertLine({ code: "1000" });
      const allowance = await insertLine({ code: "2030", unitPrice: 120000n });
      await issue();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: salary.amount + allowance.amount },
      ]);
    });

    test("multiplies the quantity by the unit price", async () => {
      await insertLine({ code: "1000", unitPrice: 5000n, quantity: 3 });
      await issue();

      expect(await boxesOfYear()).toEqual([{ box: SalaryCertificateBox.BOX_1, amount: 15000n }]);
    });

    test("subtracts a deduction from its box", async () => {
      const salary = await insertLine({ code: "1000" });
      const allowance = await insertLine({ code: "2030", unitPrice: 120000n });
      const correction = await insertLine({ code: "2050", unitPrice: 120000n });
      await issue();

      expect(await boxesOfYear()).toEqual([
        {
          box: SalaryCertificateBox.BOX_1,
          amount: salary.amount + allowance.amount - correction.amount,
        },
      ]);
    });

    test("returns a negative box when the deductions exceed the earnings", async () => {
      await insertLine({ code: "2050", unitPrice: 120000n });
      await issue();

      expect(await boxesOfYear()).toEqual([{ box: SalaryCertificateBox.BOX_1, amount: -120000n }]);
    });

    test("adds a line with a negative unit price as a negative amount", async () => {
      await insertLine({ code: "1000" });
      await insertLine({ code: "1000", unitPrice: -50000n });
      await issue();

      expect(await boxesOfYear()).toEqual([{ box: SalaryCertificateBox.BOX_1, amount: 650000n }]);
    });

    test("returns each box of the lines", async () => {
      const salary = await insertLine({ code: "1000" });
      const equityRights = await insertLine({ code: "1961", unitPrice: 300000n });
      const expenses = await insertLine({ code: "6070", unitPrice: 25000n });
      await issue();

      expect(await boxesOfYear()).toEqual(
        [
          { box: SalaryCertificateBox.BOX_1, amount: salary.amount },
          { box: SalaryCertificateBox.BOX_13_2_3, amount: expenses.amount },
          { box: SalaryCertificateBox.BOX_5, amount: equityRights.amount },
        ].toSorted((a, b) => a.box.localeCompare(b.box)),
      );
    });

    test("leaves out a line of a wage type without a box", async () => {
      const salary = await insertLine({ code: "1000" });
      const { id: wageTypeId } = await wageTypeByCode(db, organizationId, "1001");
      await db.execute(
        sql`UPDATE payroll.wage_types SET salary_certificate_box = NULL WHERE id = ${wageTypeId}`,
      );
      await insertLine({ code: "1001", unitPrice: 50000n });
      await issue();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: salary.amount },
      ]);
    });

    test("puts a line of a deduction wage type with a box as a negative amount", async () => {
      const salary = await insertLine({ code: "1000" });
      const pension = await insertLine({ code: "5052", unitPrice: 100000n });
      await issue();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: salary.amount },
        { box: SalaryCertificateBox.BOX_10_2, amount: -pension.amount },
      ]);
    });
  });

  describe("contributions", () => {
    test("returns the AHV/IV/EO contribution of the employee in box 9 as a negative amount", async () => {
      const contribution = await insertStatutoryContribution({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
      });
      await issue();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_9, amount: -contribution.amount },
      ]);
    });

    test("returns the ALV contribution of the employee in box 9", async () => {
      const contribution = await insertStatutoryContribution({
        contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
      });
      await issue();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_9, amount: -contribution.amount },
      ]);
    });

    test("returns the NBUV contribution of the employee in box 9", async () => {
      const contribution = await insertOrganizationContribution(
        OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
      );
      await issue();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_9, amount: -contribution.amount },
      ]);
    });

    test("sums the AHV/IV/EO, ALV and NBUV contributions of the employee in box 9", async () => {
      const socialSecurity = await insertStatutoryContribution({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
      });
      const unemployment = await insertStatutoryContribution({
        contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
      });
      const accident = await insertOrganizationContribution(
        OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
      );
      await issue();

      expect(await boxesOfYear()).toEqual([
        {
          box: SalaryCertificateBox.BOX_9,
          amount: -(socialSecurity.amount + unemployment.amount + accident.amount),
        },
      ]);
    });

    test("returns the BVG contribution of the employee in box 10.1", async () => {
      const contribution = await insertIndividualContribution(PayslipContributionPayer.EMPLOYEE);
      await issue();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_10_1, amount: -contribution.amount },
      ]);
    });

    test("leaves out the KTG contribution of the employee", async () => {
      await insertOrganizationContribution(OrganizationContribution.SICKNESS_INSURANCE);
      await issue();

      expect(await boxesOfYear()).toEqual([]);
    });

    test("leaves out the AHV/IV/EO contribution of the employer", async () => {
      await insertStatutoryContribution({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        payer: PayslipContributionPayer.EMPLOYER,
      });
      await issue();

      expect(await boxesOfYear()).toEqual([]);
    });

    test("leaves out the ALV contribution of the employer", async () => {
      await insertStatutoryContribution({
        contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        payer: PayslipContributionPayer.EMPLOYER,
      });
      await issue();

      expect(await boxesOfYear()).toEqual([]);
    });

    test("leaves out the BVG contribution of the employer", async () => {
      await insertIndividualContribution(PayslipContributionPayer.EMPLOYER);
      await issue();

      expect(await boxesOfYear()).toEqual([]);
    });

    test("counts only the share of the employee of a contribution paid by both", async () => {
      const employee = await insertStatutoryContribution({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
      });
      await insertStatutoryContribution({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        payer: PayslipContributionPayer.EMPLOYER,
      });
      await issue();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_9, amount: -employee.amount },
      ]);
    });

    test("leaves out the admin costs charged to the employee", async () => {
      await insertAdminCosts(PayslipContributionPayer.EMPLOYEE);
      await issue();

      expect(await boxesOfYear()).toEqual([]);
    });

    test("leaves out the admin costs charged to the employer", async () => {
      await insertAdminCosts(PayslipContributionPayer.EMPLOYER);
      await issue();

      expect(await boxesOfYear()).toEqual([]);
    });

    test("returns the lines and the contributions of a payslip in their boxes", async () => {
      const salary = await insertLine({ code: "1000" });
      const socialSecurity = await insertStatutoryContribution({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
      });
      const pension = await insertIndividualContribution(PayslipContributionPayer.EMPLOYEE);
      await insertOrganizationContribution(OrganizationContribution.SICKNESS_INSURANCE);
      await insertAdminCosts(PayslipContributionPayer.EMPLOYER);
      await issue();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: salary.amount },
        { box: SalaryCertificateBox.BOX_10_1, amount: -pension.amount },
        { box: SalaryCertificateBox.BOX_9, amount: -socialSecurity.amount },
      ]);
    });

    test("uses the system wage type of the organization", async () => {
      const contribution = await insertStatutoryContribution({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
      });
      const { id: wageTypeId } = await wageTypeByCode(db, organizationId, "5010");
      await db.execute(
        sql`UPDATE payroll.wage_types SET salary_certificate_box = '10.1' WHERE id = ${wageTypeId}`,
      );
      await issue();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_10_1, amount: -contribution.amount },
      ]);
    });

    test("leaves out a contribution whose system wage type has no box", async () => {
      await insertStatutoryContribution({ contribution: StatutoryContribution.SOCIAL_SECURITY });
      const { id: wageTypeId } = await wageTypeByCode(db, organizationId, "5010");
      await db.execute(
        sql`UPDATE payroll.wage_types SET salary_certificate_box = NULL WHERE id = ${wageTypeId}`,
      );
      await issue();

      expect(await boxesOfYear()).toEqual([]);
    });
  });

  describe("wage types of the contributions", () => {
    test("returns the system wage type of a contribution", async () => {
      await insertStatutoryContribution({ contribution: StatutoryContribution.SOCIAL_SECURITY });
      await issue();

      expect(await wageTypesOf(SalaryCertificateBox.BOX_9)).toEqual([{ code: "5010", name: null }]);
    });
  });

  describe("payslips", () => {
    test("sums the issued payslips of the year", async () => {
      const january = await insertLine({ code: "1000" });
      const februaryPayslipId = await createPayslip(db, organizationId, employmentId, FEBRUARY);
      const february = await insertLine({
        code: "1000",
        unitPrice: 710000n,
        linePayslipId: februaryPayslipId,
      });
      await issue();
      await issue(februaryPayslipId);

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: january.amount + february.amount },
      ]);
    });

    test("counts a paid payslip", async () => {
      const line = await issueWithSalary();
      await pay();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: line.amount },
      ]);
    });

    test("sums an issued and a paid payslip", async () => {
      const january = await insertLine({ code: "1000" });
      const februaryPayslipId = await createPayslip(db, organizationId, employmentId, FEBRUARY);
      const february = await insertLine({ code: "1000", linePayslipId: februaryPayslipId });
      await issue();
      await pay();
      await issue(februaryPayslipId);

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: january.amount + february.amount },
      ]);
    });

    test("leaves out a draft payslip", async () => {
      const january = await insertLine({ code: "1000" });
      const februaryPayslipId = await createPayslip(db, organizationId, employmentId, FEBRUARY);
      await insertLine({ code: "1000", linePayslipId: februaryPayslipId });
      await issue();

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: january.amount },
      ]);
    });

    test("returns no box for an issued payslip without lines or contributions", async () => {
      await issue();

      expect(await boxesOfYear()).toEqual([]);
    });

    test("puts a payslip of another year on the certificate of its year", async () => {
      const january = await issueWithSalary();
      const nextYearPayslipId = await createPayslip(
        db,
        organizationId,
        employmentId,
        JANUARY_NEXT_YEAR,
      );
      const nextYear = await insertLine({
        code: "1000",
        unitPrice: 720000n,
        linePayslipId: nextYearPayslipId,
      });
      await issue(nextYearPayslipId);

      expect(await boxesOfYear(2026)).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: january.amount },
      ]);
      expect(await boxesOfYear(2027)).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: nextYear.amount },
      ]);
    });

    test("returns only the payslips of the employee of the certificate", async () => {
      const line = await issueWithSalary();
      const otherEmployeeId = await createEmployee(db, organizationId);
      const otherEmploymentId = await createEmployment(db, organizationId, otherEmployeeId);
      const otherPayslipId = await createPayslip(db, organizationId, otherEmploymentId, JANUARY);
      const otherLine = await insertLine({
        code: "1000",
        unitPrice: 500000n,
        linePayslipId: otherPayslipId,
      });
      await issue(otherPayslipId);

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: line.amount },
      ]);
      expect(
        await boxesOf(await certificateIdOf({ certificateEmployeeId: otherEmployeeId })),
      ).toEqual([{ box: SalaryCertificateBox.BOX_1, amount: otherLine.amount }]);
    });
  });

  describe("currency", () => {
    test("converts a payslip in another currency to the base currency", async () => {
      payslipId = await createPayslip(db, organizationId, employmentId, {
        ...FEBRUARY,
        currency: "EUR",
        exchangeRate: 0.93,
      });
      await insertLine({ code: "1000", unitPrice: 100000n });
      await issue();

      expect(await boxesOfYear()).toEqual([{ box: SalaryCertificateBox.BOX_1, amount: 93000n }]);
    });

    test("rounds the converted amount to the smallest unit of the base currency", async () => {
      payslipId = await createPayslip(db, organizationId, employmentId, {
        ...FEBRUARY,
        currency: "EUR",
        exchangeRate: 0.9333,
      });
      await insertLine({ code: "1000", unitPrice: 100001n });
      await issue();

      expect(await boxesOfYear()).toEqual([{ box: SalaryCertificateBox.BOX_1, amount: 93331n }]);
    });

    test("sums payslips in the base currency and in another currency", async () => {
      const january = await insertLine({ code: "1000" });
      const februaryPayslipId = await createPayslip(db, organizationId, employmentId, {
        ...FEBRUARY,
        currency: "EUR",
        exchangeRate: 0.93,
      });
      await insertLine({ code: "1000", unitPrice: 100000n, linePayslipId: februaryPayslipId });
      await issue();
      await issue(februaryPayslipId);

      expect(await boxesOfYear()).toEqual([
        { box: SalaryCertificateBox.BOX_1, amount: january.amount + 93000n },
      ]);
    });

    test("converts the contributions of a payslip in another currency", async () => {
      payslipId = await createPayslip(db, organizationId, employmentId, {
        ...FEBRUARY,
        currency: "EUR",
        exchangeRate: 0.93,
      });
      const contribution = await insertStatutoryContribution({
        contribution: StatutoryContribution.SOCIAL_SECURITY,
      });
      await issue();

      const expected = -BigInt(Math.round(Number(contribution.amount) * 0.93));

      expect(await boxesOfYear()).toEqual([{ box: SalaryCertificateBox.BOX_9, amount: expected }]);
    });
  });

  describe("row-level security", () => {
    test.each([MembershipRole.ADMIN, MembershipRole.ACCOUNTANT, MembershipRole.REVIEWER])(
      "returns the boxes to a member with the %s role",
      async (role) => {
        const line = await issueWithSalary();
        await db.insert(memberships).values({ organizationId, userId: TEST_OTHER_USER_ID, role });

        expect(await boxesOf(await certificateIdOf(), TEST_OTHER_USER_ID)).toEqual([
          { box: SalaryCertificateBox.BOX_1, amount: line.amount },
        ]);
      },
    );

    test("returns nothing to a former member", async () => {
      await issueWithSalary();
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

      expect(await boxesOf(await certificateIdOf(), TEST_OTHER_USER_ID)).toEqual([]);
    });

    test("returns to a member only the boxes of their organizations", async () => {
      await issueWithSalary();
      const otherOrganizationId = await createOrganization(db);
      await db.insert(memberships).values({
        organizationId: otherOrganizationId,
        userId: TEST_OTHER_USER_ID,
        role: MembershipRole.ADMIN,
      });

      const rows = await listAs({ userId: TEST_OTHER_USER_ID, where: sql`true` });

      expect(rows.filter((row) => row.organizationId === organizationId)).toEqual([]);
    });
  });

  describe("access", () => {
    test("returns nothing to a user outside the organization", async () => {
      await issueWithSalary();

      const rows = await listAs({
        userId: TEST_OTHER_USER_ID,
        where: eq(salaryCertificateBoxes.organizationId, organizationId),
      });

      expect(rows).toEqual([]);
    });

    test("returns nothing without a current user", async () => {
      await issueWithSalary();

      const rows = await db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
        return tx
          .select()
          .from(salaryCertificateBoxes)
          .where(eq(salaryCertificateBoxes.organizationId, organizationId));
      });

      expect(rows).toEqual([]);
    });

    test("returns nothing of a locked organization", async () => {
      await issueWithSalary();
      const salaryCertificateId = await certificateIdOf();
      await db
        .update(subscriptions)
        .set({ status: SubscriptionStatus.INACTIVE })
        .where(eq(subscriptions.organizationId, organizationId));

      expect(await boxesOf(salaryCertificateId)).toEqual([]);
    });

    test("rejects writes", async () => {
      const error = await db
        .transaction(async (tx) => {
          await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
          await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
          return tx.execute(sql`UPDATE payroll.salary_certificate_boxes SET amount = 0`);
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot update view");
    });

    test("rejects deletes", async () => {
      const error = await db
        .transaction(async (tx) => {
          await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
          await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
          return tx.execute(sql`DELETE FROM payroll.salary_certificate_boxes`);
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot delete from view");
    });
  });
});
