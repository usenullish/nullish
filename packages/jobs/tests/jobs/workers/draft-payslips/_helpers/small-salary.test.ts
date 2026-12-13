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
  listIssuedEmployeePayslips,
  splitSmallSalaryContributions,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/small-salary";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const statutoryContributions = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryContributionRates =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;

const january = { startOn: new Date("2026-01-01"), endOn: new Date("2026-01-31") };
const february = { startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") };
const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

describe("small salary helpers", () => {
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

  const ahvRateId = async () => {
    const [rate] = await db
      .select({ id: statutoryContributionRates.id })
      .from(statutoryContributionRates)
      .where(
        and(
          eq(statutoryContributionRates.contribution, StatutoryContribution.SOCIAL_SECURITY),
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
      const statutoryContributionRateId = await ahvRateId();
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

  const asUser = <T>(
    run: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>,
  ) =>
    db.transaction(async (tx) => {
      await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
      return run(tx);
    });

  const issuedPayslipsOf = ({ employeeId }: { employeeId: string }) =>
    asUser((tx) => listIssuedEmployeePayslips({ tx, payslip: { employeeId, ...march } }));

  describe("listIssuedEmployeePayslips", () => {
    test("returns the base of an earlier issued payslip", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({ ...employment, dates: february });

      expect(await issuedPayslipsOf({ employeeId })).toEqual([
        { base: 100_000n, socialSecurityBase: 0n },
      ]);
    });

    test("returns the AHV/IV/EO base of an earlier issued payslip once", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({ ...employment, dates: february, base: 300_000n });

      expect(await issuedPayslipsOf({ employeeId })).toEqual([
        { base: 100_000n, socialSecurityBase: 300_000n },
      ]);
    });

    test("returns the payslips of every employment of the employee", async () => {
      const { employeeId, ...first } = await hire({ endOn: january.endOn });
      await addPayslip({ ...first, dates: january });
      const { employeeId: _, ...second } = await hire({ employeeId, startOn: february.startOn });
      await addPayslip({ ...second, dates: february });

      expect(await issuedPayslipsOf({ employeeId })).toHaveLength(2);
    });

    test("skips an earlier draft", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({ ...employment, dates: february, issued: false });

      expect(await issuedPayslipsOf({ employeeId })).toEqual([]);
    });

    test("skips a payslip of the previous year", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({
        ...employment,
        dates: { startOn: new Date("2025-12-01"), endOn: new Date("2025-12-31") },
      });

      expect(await issuedPayslipsOf({ employeeId })).toEqual([]);
    });

    test("skips the payslips of another employee", async () => {
      const { employeeId: _, ...other } = await hire();
      await addPayslip({ ...other, dates: february });
      const { employeeId } = await hire();

      expect(await issuedPayslipsOf({ employeeId })).toEqual([]);
    });
  });

  describe("splitSmallSalaryContributions", () => {
    const contribution = ({
      hasSmallSalaryExemption,
      smallSalaryAnnualLimit,
    }: {
      hasSmallSalaryExemption: boolean;
      smallSalaryAnnualLimit: Nullable<bigint>;
    }) => ({
      organizationId,
      payslip: {
        id: crypto.randomUUID(),
        employmentId: crypto.randomUUID(),
        employeeId: crypto.randomUUID(),
        ...march,
        employmentStartOn: march.startOn,
      },
      rate: {
        id: crypto.randomUUID(),
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
        retireeAnnualExemption: null,
        annualMaxSalary: null,
        smallSalaryAnnualLimit,
      },
      base: 100_000n,
      hasRetireeExemption: false,
      hasSmallSalaryExemption,
    });

    test("returns nothing without contributions", () => {
      expect(splitSmallSalaryContributions({ contributions: [] })).toEqual([[], []]);
    });

    test("keeps a contribution without the small salary exemption as it is", () => {
      const ahv = contribution({
        hasSmallSalaryExemption: false,
        smallSalaryAnnualLimit: 250_000n,
      });

      expect(splitSmallSalaryContributions({ contributions: [ahv] })).toEqual([[ahv], []]);
    });

    test("puts a contribution with the small salary exemption apart with its yearly limit", () => {
      const ahv = contribution({ hasSmallSalaryExemption: true, smallSalaryAnnualLimit: 250_000n });

      expect(splitSmallSalaryContributions({ contributions: [ahv] })).toEqual([
        [],
        [{ contribution: ahv, smallSalaryAnnualLimit: 250_000n }],
      ]);
    });

    test("keeps a contribution of a rate without a yearly limit as it is", () => {
      const ahv = contribution({ hasSmallSalaryExemption: true, smallSalaryAnnualLimit: null });

      expect(splitSmallSalaryContributions({ contributions: [ahv] })).toEqual([[ahv], []]);
    });
  });
});
