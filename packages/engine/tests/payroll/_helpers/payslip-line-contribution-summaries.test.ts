import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, eq, sql } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import type { Tx } from "@usenullish/nullish-db";
import {
  CivilStatus,
  ContributionPayer,
  DbSchema,
  LegalSex,
  OrganizationContribution,
  PayslipContributionPayer,
  PayslipLineContributionType,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import {
  countPayslipLineContributionSummaries,
  listPayslipLineContributionSummaries,
} from "../../../src/payroll/_helpers/payslip-line-contribution-summaries";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
const statutoryContributions = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryContributionRates =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const organizationContributions = DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema;
const organizationContributionRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const createPayslip = async (organizationId: string): Promise<string> => {
  const [batch] = await db
    .insert(batches)
    .values({ organizationId, ...march })
    .returning();
  assertNonNullish(batch);

  const [employee] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName: "Muster",
      firstName: "Anne",
      legalSex: LegalSex.FEMALE,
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

  const employmentId = await insertEmployment({
    db,
    organizationId,
    employeeId: employee.id,
    startOn: new Date("2024-01-01"),
    workingScheduleId: await workingScheduleIdOf(db, organizationId),
  });

  const [position] = await db
    .select()
    .from(positions)
    .where(eq(positions.employmentId, employmentId));
  assertNonNullish(position);

  const [payslip] = await db
    .insert(payslips)
    .values({
      organizationId,
      batchId: batch.id,
      employmentId,
      positionId: position.id,
      ...march,
      currency: "CHF",
    })
    .returning();
  assertNonNullish(payslip);
  return payslip.id;
};

const asUser = <T>({ userId, fn }: { userId: string; fn: (tx: Tx) => Promise<T> }) =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    return await fn(tx);
  });

describe("payroll/_helpers/payslip-line-contribution-summaries", () => {
  let payslipId: string;
  let emptyPayslipId: string;
  let monthlySalaryId: string;
  let bonusId: string;
  let socialSecurityEmployeeId: string;
  let socialSecurityEmployerId: string;
  let familyAllowanceId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const organizationId = await createOrganization(db, TEST_USER_ID);

    payslipId = await createPayslip(organizationId);
    emptyPayslipId = await createPayslip(organizationId);

    const [wageType] = await db
      .select()
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, organizationId), eq(wageTypes.code, "1000")));
    assertNonNullish(wageType);

    const [monthlySalary, bonus] = await db
      .insert(lines)
      .values([
        {
          organizationId,
          payslipId,
          wageTypeId: wageType.id,
          quantity: 1,
          unitPrice: 600000n,
          createdAt: new Date("2026-03-31T10:00:00.001Z"),
        },
        {
          organizationId,
          payslipId,
          wageTypeId: wageType.id,
          quantity: 2,
          unitPrice: 50000n,
          createdAt: new Date("2026-03-31T10:00:00.000Z"),
        },
      ])
      .returning();
    assertNonNullish(monthlySalary);
    assertNonNullish(bonus);
    monthlySalaryId = monthlySalary.id;
    bonusId = bonus.id;

    const [statutoryRate] = await db
      .select()
      .from(statutoryContributionRates)
      .where(eq(statutoryContributionRates.contribution, StatutoryContribution.SOCIAL_SECURITY));
    assertNonNullish(statutoryRate);

    const [socialSecurityEmployee, socialSecurityEmployer] = await db
      .insert(statutoryContributions)
      .values(
        [PayslipContributionPayer.EMPLOYEE, PayslipContributionPayer.EMPLOYER].map((payer) => ({
          organizationId,
          payslipId,
          statutoryContributionRateId: statutoryRate.id,
          payer,
          base: 700000n,
        })),
      )
      .returning();
    assertNonNullish(socialSecurityEmployee);
    assertNonNullish(socialSecurityEmployer);
    socialSecurityEmployeeId = socialSecurityEmployee.id;
    socialSecurityEmployerId = socialSecurityEmployer.id;

    const [familyAllowanceRate] = await db
      .insert(organizationContributionRates)
      .values({
        organizationId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 0.5,
      })
      .returning();
    assertNonNullish(familyAllowanceRate);

    const [familyAllowance] = await db
      .insert(organizationContributions)
      .values({
        organizationId,
        payslipId,
        organizationContributionRateId: familyAllowanceRate.id,
        payer: PayslipContributionPayer.EMPLOYER,
        base: 700000n,
      })
      .returning();
    assertNonNullish(familyAllowance);
    familyAllowanceId = familyAllowance.id;
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = ({
    userId = TEST_USER_ID,
    id = payslipId,
    filters,
    sort = { field: "contribution", direction: "asc" },
    pagination = { limit: 100, offset: 0 },
  }: {
    userId?: string;
    id?: string;
    filters?: Parameters<typeof listPayslipLineContributionSummaries>[0]["filters"];
    sort?: Parameters<typeof listPayslipLineContributionSummaries>[0]["sort"];
    pagination?: Parameters<typeof listPayslipLineContributionSummaries>[0]["pagination"];
  } = {}) =>
    asUser({
      userId,
      fn: (tx) =>
        listPayslipLineContributionSummaries({ tx, payslipId: id, filters, sort, pagination }),
    });

  const count = ({
    userId = TEST_USER_ID,
    id = payslipId,
    filters,
  }: {
    userId?: string;
    id?: string;
    filters?: Parameters<typeof countPayslipLineContributionSummaries>[0]["filters"];
  } = {}) =>
    asUser({
      userId,
      fn: (tx) => countPayslipLineContributionSummaries({ tx, payslipId: id, filters }),
    });

  const idsOf = (rows: Awaited<ReturnType<typeof list>>) =>
    rows.map(({ employee, employer }) => employee.id ?? employer.id);

  describe("lines", () => {
    test("returns each line as its own row with its id and amount as the employee share", async () => {
      const rows = await list({ filters: { type: PayslipLineContributionType.LINE } });

      expect(
        rows
          .map(({ type, quantity, unitPrice, contributionType, employee, employer }) => ({
            type,
            quantity: Number(quantity),
            unitPrice,
            contributionType,
            employee: { id: employee.id, amount: employee.amount },
            employer: { id: employer.id, amount: employer.amount },
          }))
          .toSorted((a, b) => a.quantity - b.quantity),
      ).toEqual([
        {
          type: PayslipLineContributionType.LINE,
          quantity: 1,
          unitPrice: 600000n,
          contributionType: null,
          employee: { id: monthlySalaryId, amount: 600000n },
          employer: { id: null, amount: null },
        },
        {
          type: PayslipLineContributionType.LINE,
          quantity: 2,
          unitPrice: 50000n,
          contributionType: null,
          employee: { id: bonusId, amount: 100000n },
          employer: { id: null, amount: null },
        },
      ]);
    });
  });

  describe("contributions", () => {
    test("merges the employee and employer shares of a contribution into one row", async () => {
      const rows = await list({ filters: { type: PayslipLineContributionType.CONTRIBUTION } });

      const socialSecurity = rows.find(
        ({ contribution }) => contribution === StatutoryContribution.SOCIAL_SECURITY,
      );

      expect(socialSecurity?.base).toBe(700000n);
      expect(socialSecurity?.employee.id).toBe(socialSecurityEmployeeId);
      expect(socialSecurity?.employer.id).toBe(socialSecurityEmployerId);
      expect(socialSecurity?.employee.amount).toBeGreaterThan(0n);
      expect(socialSecurity?.employer.amount).toBe(socialSecurity?.employee.amount ?? null);
    });

    test("returns the audit fields of each payer", async () => {
      const rows = await list({ filters: { type: PayslipLineContributionType.CONTRIBUTION } });

      const socialSecurity = rows.find(
        ({ contribution }) => contribution === StatutoryContribution.SOCIAL_SECURITY,
      );

      expect(socialSecurity?.employee.createdAt).toBeInstanceOf(Date);
      expect(socialSecurity?.employee.updatedAt).toBeInstanceOf(Date);
      expect(socialSecurity?.employee.version).toBe(1);
      expect(socialSecurity?.employer.createdAt).toBeInstanceOf(Date);
      expect(socialSecurity?.employer.updatedAt).toBeInstanceOf(Date);
      expect(socialSecurity?.employer.version).toBe(1);
    });

    test("returns a contribution paid by the employer only without an employee share", async () => {
      const rows = await list({ filters: { type: PayslipLineContributionType.CONTRIBUTION } });

      const familyAllowance = rows.find(
        ({ contribution }) => contribution === OrganizationContribution.FAMILY_ALLOWANCE,
      );

      expect(familyAllowance?.employee).toEqual({
        id: null,
        amount: null,
        createdAt: null,
        updatedAt: null,
        version: null,
      });
      expect(familyAllowance?.employer.id).toBe(familyAllowanceId);
      expect(familyAllowance?.employer.amount).toBeGreaterThan(0n);
    });
  });

  describe("filters", () => {
    test("returns the lines and the contributions without a filter", async () => {
      expect(await list()).toHaveLength(4);
    });

    test("returns only the contributions", async () => {
      expect(
        idsOf(await list({ filters: { type: PayslipLineContributionType.CONTRIBUTION } })),
      ).toEqual([familyAllowanceId, socialSecurityEmployeeId]);
    });
  });

  describe("sort", () => {
    test("sorts by contribution, the lines last", async () => {
      const rows = await list();

      expect(rows.map(({ contribution }) => contribution)).toEqual([
        OrganizationContribution.FAMILY_ALLOWANCE,
        StatutoryContribution.SOCIAL_SECURITY,
        null,
        null,
      ]);
    });

    test("sorts by type, the lines first", async () => {
      const rows = await list({ sort: { field: "type", direction: "desc" } });

      expect(rows.map(({ type }) => type)).toEqual([
        PayslipLineContributionType.LINE,
        PayslipLineContributionType.LINE,
        PayslipLineContributionType.CONTRIBUTION,
        PayslipLineContributionType.CONTRIBUTION,
      ]);
    });

    test("orders the rows of the same type by creation", async () => {
      const rows = await list({ sort: { field: "type", direction: "desc" } });

      expect(rows.slice(0, 2).map(({ employee }) => employee.id)).toEqual([
        bonusId,
        monthlySalaryId,
      ]);
    });
  });

  describe("pagination", () => {
    test("returns a page of rows, a merged contribution counting as one", async () => {
      expect(idsOf(await list({ pagination: { limit: 1, offset: 1 } }))).toEqual([
        socialSecurityEmployeeId,
      ]);
    });
  });

  describe("count", () => {
    test("counts a merged contribution as one row", async () => {
      expect(await count()).toBe(4);
    });

    test("counts the filtered rows", async () => {
      expect(await count({ filters: { type: PayslipLineContributionType.LINE } })).toBe(2);
    });

    test("counts nothing for a payslip without lines or contributions", async () => {
      expect(await count({ id: emptyPayslipId })).toBe(0);
    });
  });

  describe("row-level security", () => {
    test("returns nothing to a user outside the organization", async () => {
      expect(await list({ userId: TEST_OTHER_USER_ID })).toEqual([]);
      expect(await count({ userId: TEST_OTHER_USER_ID })).toBe(0);
    });
  });
});
