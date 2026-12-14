import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  PayslipContributionPayer,
  PayslipContributionType,
  PayslipLineContributionType,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import { DbCollectionPayslipLinesContributions } from "../../../src/payroll/records/payslip-lines-contributions";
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
const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const payslipStatutoryContributions = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryContributionRates =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const createPayslip = async ({
  organizationId,
  batchId,
}: {
  organizationId: string;
  batchId: string;
}): Promise<string> => {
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
      batchId,
      employmentId,
      positionId: position.id,
      ...march,
      currency: "CHF",
    })
    .returning();
  assertNonNullish(payslip);
  return payslip.id;
};

describe("payroll/records/payslip-lines-contributions", () => {
  let payslipId: string;
  let otherPayslipId: string;
  let monthlySalaryLineId: string;
  let bonusLineId: string;
  let contributionId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const organizationId = await createOrganization(db, TEST_USER_ID);

    const [batch] = await db
      .insert(batches)
      .values({ organizationId, ...march })
      .returning();
    assertNonNullish(batch);

    payslipId = await createPayslip({ organizationId, batchId: batch.id });
    otherPayslipId = await createPayslip({ organizationId, batchId: batch.id });

    const [wageType] = await db
      .select()
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, organizationId), eq(wageTypes.code, "1000")));
    assertNonNullish(wageType);

    const [monthlySalaryLine] = await db
      .insert(payslipLines)
      .values({
        organizationId,
        payslipId,
        wageTypeId: wageType.id,
        quantity: 1,
        unitPrice: 600000n,
      })
      .returning();
    assertNonNullish(monthlySalaryLine);
    monthlySalaryLineId = monthlySalaryLine.id;

    const [bonusLine] = await db
      .insert(payslipLines)
      .values({
        organizationId,
        payslipId,
        wageTypeId: wageType.id,
        quantity: 2,
        unitPrice: 50000n,
      })
      .returning();
    assertNonNullish(bonusLine);
    bonusLineId = bonusLine.id;

    const [statutoryRate] = await db
      .select()
      .from(statutoryContributionRates)
      .where(eq(statutoryContributionRates.contribution, StatutoryContribution.SOCIAL_SECURITY));
    assertNonNullish(statutoryRate);

    const [contribution] = await db
      .insert(payslipStatutoryContributions)
      .values({
        organizationId,
        payslipId,
        statutoryContributionRateId: statutoryRate.id,
        payer: PayslipContributionPayer.EMPLOYEE,
        base: 700000n,
      })
      .returning();
    assertNonNullish(contribution);
    contributionId = contribution.id;
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = async ({
    userId = TEST_USER_ID,
    foreignKeyId = payslipId,
    ...args
  }: {
    userId?: string;
    foreignKeyId?: string;
  } & Partial<
    Parameters<ReturnType<typeof DbCollectionPayslipLinesContributions.create>["list"]>[0]
  > = {}) => {
    const result = await DbCollectionPayslipLinesContributions.create({
      db,
      userId,
      foreignKeyId,
    }).list({
      pagination: { limit: 100, offset: 0 },
      sort: { field: "createdAt", direction: "asc" },
      ...args,
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  const idsOf = ({ data }: Awaited<ReturnType<typeof list>>) => data.map(({ id }) => id);

  describe("list", () => {
    test("returns the lines and the contributions of the payslip", async () => {
      const { data } = await list();

      expect(
        data.map(({ id, type, contributionType, amount }) => ({
          id,
          type,
          contributionType,
          amount,
        })),
      ).toEqual([
        {
          id: monthlySalaryLineId,
          type: PayslipLineContributionType.LINE,
          contributionType: null,
          amount: 600000n,
        },
        {
          id: bonusLineId,
          type: PayslipLineContributionType.LINE,
          contributionType: null,
          amount: 100000n,
        },
        {
          id: contributionId,
          type: PayslipLineContributionType.CONTRIBUTION,
          contributionType: PayslipContributionType.STATUTORY,
          amount: expect.any(BigInt),
        },
      ]);
    });

    test("returns nothing for a payslip without lines or contributions", async () => {
      expect((await list({ foreignKeyId: otherPayslipId })).data).toEqual([]);
    });

    test("returns nothing to a user outside the organization", async () => {
      expect((await list({ userId: TEST_OTHER_USER_ID })).data).toEqual([]);
    });
  });

  describe("filters", () => {
    test("returns only the lines", async () => {
      expect(idsOf(await list({ filters: { type: PayslipLineContributionType.LINE } }))).toEqual([
        monthlySalaryLineId,
        bonusLineId,
      ]);
    });

    test("returns only the contributions", async () => {
      expect(
        idsOf(await list({ filters: { type: PayslipLineContributionType.CONTRIBUTION } })),
      ).toEqual([contributionId]);
    });
  });

  describe("pagination", () => {
    test("returns a page with the total", async () => {
      const result = await list({
        pagination: { limit: 1, offset: 1 },
        count: { mode: "exact" },
      });

      expect(idsOf(result)).toEqual([bonusLineId]);
      expect(result.pagination).toEqual({ total: 3 });
    });

    test("returns no total without an exact count", async () => {
      expect((await list()).pagination).toBeUndefined();
    });
  });

  describe("sort", () => {
    test("sorts by type", async () => {
      const { data } = await list({ sort: { field: "type", direction: "desc" } });

      expect(data.map(({ type }) => type)).toEqual([
        PayslipLineContributionType.LINE,
        PayslipLineContributionType.LINE,
        PayslipLineContributionType.CONTRIBUTION,
      ]);
    });

    test("sorts by amount", async () => {
      const { data } = await list({
        filters: { type: PayslipLineContributionType.LINE },
        sort: { field: "amount", direction: "asc" },
      });

      expect(data.map(({ id }) => id)).toEqual([bonusLineId, monthlySalaryLineId]);
    });
  });
});
