import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import type { Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  ContributionPayer,
  DbSchema,
  PayslipContributionPayer,
  PayslipStatus,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import {
  createBatch,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  resetDb,
  seedUser,
  TEST_USER_ID,
  wageTypeIdByCode,
} from "../../../../_test-utils";
import {
  getPayslipEmployment,
  listIssuedUnemploymentInsurancePayslips,
  splitAnnualMaxSalaryContributions,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/annual-max-salary";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const statutoryContributions = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryContributionRates =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;

const february = { startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") };
const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

describe("annual max salary helpers", () => {
  let organizationId: string;
  let monthlySalaryId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
    monthlySalaryId = await wageTypeIdByCode({ db, organizationId, code: "1000" });
  });

  const hire = async ({
    employeeId: existingEmployeeId,
    bornOn,
    startOn = new Date("2025-01-01"),
    endOn = null,
  }: { employeeId?: string; bornOn?: Date; startOn?: Date; endOn?: Nullable<Date> } = {}) => {
    const employeeId = existingEmployeeId ?? (await createEmployee({ db, organizationId }));
    if (bornOn !== undefined) {
      await db.update(employees).set({ bornOn }).where(eq(employees.id, employeeId));
    }
    const { employmentId, positionId } = await createEmployment({
      db,
      organizationId,
      employeeId,
      startOn,
      endOn,
    });
    return { employeeId, employmentId, positionId };
  };

  const alvRateId = async () => {
    const [rate] = await db
      .select({ id: statutoryContributionRates.id })
      .from(statutoryContributionRates)
      .where(
        and(
          eq(statutoryContributionRates.contribution, StatutoryContribution.UNEMPLOYMENT_INSURANCE),
          isNull(statutoryContributionRates.endOn),
        ),
      );
    return rate?.id ?? "";
  };

  const addPayslip = async ({
    employmentId,
    positionId,
    dates,
    salary = 100_000n,
    base,
    issued = true,
  }: {
    employmentId: string;
    positionId: string;
    dates: { startOn: Date; endOn: Date };
    salary?: bigint;
    base?: bigint;
    issued?: boolean;
  }) => {
    const payslipId = await createPayslip({
      db,
      organizationId,
      batchId: await createBatch({ db, organizationId, ...dates }),
      employmentId,
      positionId,
      ...dates,
    });
    await db.insert(payslipLines).values({
      organizationId,
      payslipId,
      wageTypeId: monthlySalaryId,
      quantity: 1,
      unitPrice: salary,
    });
    if (base !== undefined) {
      const statutoryContributionRateId = await alvRateId();
      await db.insert(statutoryContributions).values(
        [PayslipContributionPayer.EMPLOYEE, PayslipContributionPayer.EMPLOYER].map((payer) => ({
          organizationId,
          payslipId,
          statutoryContributionRateId,
          payer,
          base,
        })),
      );
    }
    if (issued) {
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.id, payslipId));
    }
    return payslipId;
  };

  const marchPayslipId = ({
    employmentId,
    positionId,
  }: {
    employmentId: string;
    positionId: string;
  }) => addPayslip({ employmentId, positionId, dates: march, issued: false });

  const asUser = <T>(
    run: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>,
  ) =>
    db.transaction(async (tx) => {
      await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
      return run(tx);
    });

  const issuedPayslipsOf = ({ payslipId }: { payslipId: string }) =>
    asUser(async (tx) =>
      listIssuedUnemploymentInsurancePayslips({
        tx,
        payslip: await getPayslipEmployment({ tx, payslipId }),
      }),
    );

  describe("getPayslipEmployment", () => {
    test("returns the employment, the dates and the start of the employment of the payslip", async () => {
      const { employeeId: _, ...employment } = await hire();
      const payslipId = await marchPayslipId(employment);

      expect(await asUser((tx) => getPayslipEmployment({ tx, payslipId }))).toEqual({
        employmentId: employment.employmentId,
        ...march,
        employmentStartOn: new Date("2025-01-01"),
      });
    });
  });

  describe("listIssuedUnemploymentInsurancePayslips", () => {
    test("returns the salary of an earlier issued payslip", async () => {
      const { employeeId: _, ...employment } = await hire();
      await addPayslip({ ...employment, dates: february });
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([
        { base: 100_000n, unemploymentInsuranceBase: 0n },
      ]);
    });

    test("returns the ALV base of an earlier issued payslip once", async () => {
      const { employeeId: _, ...employment } = await hire();
      await addPayslip({ ...employment, dates: february, base: 90_000n });
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([
        { base: 100_000n, unemploymentInsuranceBase: 90_000n },
      ]);
    });

    test("skips an earlier draft", async () => {
      const { employeeId: _, ...employment } = await hire();
      await addPayslip({ ...employment, dates: february, issued: false });
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([]);
    });

    test("skips an earlier payslip without the ALV", async () => {
      const { employeeId: _, ...employment } = await hire({ bornOn: new Date("1961-01-10") });
      await addPayslip({ ...employment, dates: february });
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([]);
    });

    test("skips a payslip of the previous year", async () => {
      const { employeeId: _, ...employment } = await hire();
      await addPayslip({
        ...employment,
        dates: { startOn: new Date("2025-12-01"), endOn: new Date("2025-12-31") },
      });
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([]);
    });

    test("skips the payslips of another employment of the employee", async () => {
      const { employeeId, ...other } = await hire({ endOn: february.endOn });
      await addPayslip({ ...other, dates: february });
      const { employeeId: _, ...employment } = await hire({ employeeId, startOn: march.startOn });
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([]);
    });
  });

  describe("splitAnnualMaxSalaryContributions", () => {
    const contribution = ({ annualMaxSalary }: { annualMaxSalary: Nullable<bigint> }) => ({
      organizationId,
      payslipId: crypto.randomUUID(),
      rate: {
        id: crypto.randomUUID(),
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
        retireeAnnualExemption: null,
        annualMaxSalary,
      },
      base: 600_000n,
      hasRetireeExemption: false,
    });

    test("returns nothing without contributions", () => {
      expect(splitAnnualMaxSalaryContributions({ contributions: [] })).toEqual([[], []]);
    });

    test("keeps a contribution of a rate without a yearly maximum salary as it is", () => {
      const ahv = contribution({ annualMaxSalary: null });

      expect(splitAnnualMaxSalaryContributions({ contributions: [ahv] })).toEqual([[ahv], []]);
    });

    test("puts a contribution of a rate with a yearly maximum salary apart with its maximum", () => {
      const alv = contribution({ annualMaxSalary: 14_820_000n });

      expect(splitAnnualMaxSalaryContributions({ contributions: [alv] })).toEqual([
        [],
        [{ contribution: alv, annualMaxSalary: 14_820_000n }],
      ]);
    });

    test("splits the contributions of a payslip", () => {
      const ahv = contribution({ annualMaxSalary: null });
      const alv = contribution({ annualMaxSalary: 14_820_000n });

      expect(splitAnnualMaxSalaryContributions({ contributions: [ahv, alv] })).toEqual([
        [ahv],
        [{ contribution: alv, annualMaxSalary: 14_820_000n }],
      ]);
    });
  });
});
