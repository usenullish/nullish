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
  getRetireePayslip,
  listEmployeeEmployments,
  listIssuedRetireePayslips,
  splitRetireeExemptionContributions,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/retiree-exemption";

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

describe("retiree exemption helpers", () => {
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

  const hireRetiree = async ({ bornOn = new Date("1961-01-10") }: { bornOn?: Date } = {}) => {
    const employeeId = await createEmployee({ db, organizationId });
    await db.update(employees).set({ bornOn }).where(eq(employees.id, employeeId));
    const { employmentId, positionId } = await createEmployment({
      db,
      organizationId,
      employeeId,
      startOn: new Date("2025-01-01"),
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
      listIssuedRetireePayslips({ tx, payslip: await getRetireePayslip({ tx, payslipId }) }),
    );

  describe("getRetireePayslip", () => {
    test("returns the employee, the dates and the retirement date of the payslip", async () => {
      const { employeeId, ...employment } = await hireRetiree();
      const payslipId = await marchPayslipId(employment);

      expect(await asUser((tx) => getRetireePayslip({ tx, payslipId }))).toEqual({
        employeeId,
        ...march,
        retiresOn: new Date("2026-01-10"),
      });
    });
  });

  describe("listIssuedRetireePayslips", () => {
    test("returns the salary of an earlier issued payslip with the retiree exemption", async () => {
      const { employeeId: _, ...employment } = await hireRetiree();
      await addPayslip({ ...employment, dates: february });
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([
        { base: 100_000n, socialSecurityBase: 0n },
      ]);
    });

    test("returns the AHV/IV/EO base of an earlier issued payslip once", async () => {
      const { employeeId: _, ...employment } = await hireRetiree();
      await addPayslip({ ...employment, dates: february, base: -60_000n });
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([
        { base: 100_000n, socialSecurityBase: -60_000n },
      ]);
    });

    test("skips an earlier draft", async () => {
      const { employeeId: _, ...employment } = await hireRetiree();
      await addPayslip({ ...employment, dates: february, issued: false });
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([]);
    });

    test("skips an earlier payslip without the retiree exemption", async () => {
      const { employeeId: _, ...employment } = await hireRetiree();
      await addPayslip({ ...employment, dates: january });
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([]);
    });

    test("skips a payslip of the previous year", async () => {
      const { employeeId: _, ...employment } = await hireRetiree({
        bornOn: new Date("1960-06-10"),
      });
      await addPayslip({
        ...employment,
        dates: { startOn: new Date("2025-12-01"), endOn: new Date("2025-12-31") },
      });
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([]);
    });

    test("skips the payslips of another employee", async () => {
      const { employeeId: _, ...other } = await hireRetiree();
      await addPayslip({ ...other, dates: february });
      const { employeeId: __, ...employment } = await hireRetiree();
      const payslipId = await marchPayslipId(employment);

      expect(await issuedPayslipsOf({ payslipId })).toEqual([]);
    });
  });

  describe("listEmployeeEmployments", () => {
    test("returns the employments of the employee", async () => {
      const { employeeId, employmentId } = await hireRetiree();
      await hireRetiree();

      const employments = await asUser((tx) => listEmployeeEmployments({ tx, employeeId }));

      expect(employments.map(({ id }) => id)).toEqual([employmentId]);
    });
  });

  describe("splitRetireeExemptionContributions", () => {
    const contribution = ({
      hasRetireeExemption,
      retireeAnnualExemption,
    }: {
      hasRetireeExemption: boolean;
      retireeAnnualExemption: Nullable<bigint>;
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
        retireeAnnualExemption,
        annualMaxSalary: null,
        smallSalaryAnnualLimit: null,
      },
      base: 600_000n,
      hasRetireeExemption,
      hasSmallSalaryExemption: false,
    });

    test("returns nothing without contributions", () => {
      expect(splitRetireeExemptionContributions({ contributions: [] })).toEqual([[], []]);
    });

    test("keeps a contribution without the retiree exemption as it is", () => {
      const ahv = contribution({ hasRetireeExemption: false, retireeAnnualExemption: 1_680_000n });

      expect(splitRetireeExemptionContributions({ contributions: [ahv] })).toEqual([[ahv], []]);
    });

    test("puts a contribution with the retiree exemption apart with its yearly exemption", () => {
      const ahv = contribution({ hasRetireeExemption: true, retireeAnnualExemption: 1_680_000n });

      expect(splitRetireeExemptionContributions({ contributions: [ahv] })).toEqual([
        [],
        [{ contribution: ahv, annualExemption: 1_680_000n }],
      ]);
    });

    test("keeps a contribution of a rate without a yearly exemption as it is", () => {
      const alv = contribution({ hasRetireeExemption: true, retireeAnnualExemption: null });

      expect(splitRetireeExemptionContributions({ contributions: [alv] })).toEqual([[alv], []]);
    });

    test("splits the contributions of several payslips", () => {
      const retiree = contribution({
        hasRetireeExemption: true,
        retireeAnnualExemption: 1_680_000n,
      });
      const other = contribution({
        hasRetireeExemption: false,
        retireeAnnualExemption: 1_680_000n,
      });

      expect(splitRetireeExemptionContributions({ contributions: [retiree, other] })).toEqual([
        [other],
        [{ contribution: retiree, annualExemption: 1_680_000n }],
      ]);
    });
  });
});
