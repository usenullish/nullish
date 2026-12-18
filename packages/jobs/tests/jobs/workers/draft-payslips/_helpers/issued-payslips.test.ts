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
  listIssuedPayslips,
  splitContributions,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/issued-payslips";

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

describe("issued payslips helpers", () => {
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

  const currentRateId = async (contribution: StatutoryContribution) => {
    const [rate] = await db
      .select({ id: statutoryContributionRates.id })
      .from(statutoryContributionRates)
      .where(
        and(
          eq(statutoryContributionRates.contribution, contribution),
          isNull(statutoryContributionRates.endOn),
        ),
      );
    return rate?.id ?? "";
  };

  const addBase = async ({
    payslipId,
    contribution,
    base,
  }: {
    payslipId: string;
    contribution: StatutoryContribution;
    base: bigint;
  }) => {
    const statutoryContributionRateId = await currentRateId(contribution);
    await db.insert(statutoryContributions).values(
      [PayslipContributionPayer.EMPLOYEE, PayslipContributionPayer.EMPLOYER].map((payer) => ({
        organizationId,
        payslipId,
        statutoryContributionRateId,
        payer,
        base,
      })),
    );
  };

  const addPayslip = async ({
    employmentId,
    positionId,
    dates,
    salary = 100_000n,
    base,
    unemploymentInsuranceBase,
    issued = true,
    currency = "CHF",
    exchangeRate = 1,
  }: {
    employmentId: string;
    positionId: string;
    dates: { startOn: Date; endOn: Date };
    salary?: bigint;
    base?: bigint;
    unemploymentInsuranceBase?: bigint;
    issued?: boolean;
    currency?: string;
    exchangeRate?: number;
  }) => {
    const payslipId = await createPayslip({
      db,
      organizationId,
      batchId: await createBatch({ db, organizationId, ...dates }),
      employmentId,
      positionId,
      ...dates,
      currency,
      exchangeRate,
    });
    await db.insert(payslipLines).values({
      organizationId,
      payslipId,
      wageTypeId: monthlySalaryId,
      quantity: 1,
      unitPrice: salary,
    });
    if (base !== undefined) {
      await addBase({ payslipId, contribution: StatutoryContribution.SOCIAL_SECURITY, base });
    }
    if (unemploymentInsuranceBase !== undefined) {
      await addBase({
        payslipId,
        contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        base: unemploymentInsuranceBase,
      });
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

  const issuedPayslipsBefore = ({
    employeeId,
    payslipId,
  }: {
    employeeId: string;
    payslipId: string;
  }) =>
    asUser((tx) => listIssuedPayslips({ tx, payslip: { id: payslipId, employeeId, ...march } }));

  const issuedPayslipsOf = async ({
    employeeId,
    ...draft
  }: {
    employeeId: string;
    employmentId: string;
    positionId: string;
    currency?: string;
    exchangeRate?: number;
  }) =>
    issuedPayslipsBefore({
      employeeId,
      payslipId: await addPayslip({ ...draft, dates: march, issued: false }),
    });

  describe("listIssuedPayslips", () => {
    test("returns the base of an earlier issued payslip", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({ ...employment, dates: february });

      expect(await issuedPayslipsOf({ employeeId, ...employment })).toEqual([
        {
          employmentId: employment.employmentId,
          bases: { lines: 100_000n, socialSecurity: 0n, unemploymentInsurance: 0n },
          paysUnemploymentInsurance: true,
          hasRetireeExemption: false,
        },
      ]);
    });

    test("returns the AHV/IV/EO base of an earlier issued payslip once", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({ ...employment, dates: february, base: 300_000n });

      expect(await issuedPayslipsOf({ employeeId, ...employment })).toEqual([
        expect.objectContaining({
          bases: { lines: 100_000n, socialSecurity: 300_000n, unemploymentInsurance: 0n },
        }),
      ]);
    });

    test("returns the ALV base of an earlier issued payslip once", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({ ...employment, dates: february, unemploymentInsuranceBase: 90_000n });

      expect(await issuedPayslipsOf({ employeeId, ...employment })).toEqual([
        expect.objectContaining({
          bases: { lines: 100_000n, socialSecurity: 0n, unemploymentInsurance: 90_000n },
        }),
      ]);
    });

    test("returns the amounts of an earlier payslip in CHF in the currency of the draft", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({
        ...employment,
        dates: february,
        base: 100_000n,
        unemploymentInsuranceBase: 93_000n,
      });

      expect(
        await issuedPayslipsOf({ employeeId, ...employment, currency: "EUR", exchangeRate: 0.93 }),
      ).toEqual([
        expect.objectContaining({
          bases: { lines: 107_527n, socialSecurity: 107_527n, unemploymentInsurance: 100_000n },
        }),
      ]);
    });

    test("converts an earlier payslip at its own rate", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({
        ...employment,
        dates: february,
        base: 100_000n,
        currency: "EUR",
        exchangeRate: 0.96,
      });

      expect(
        await issuedPayslipsOf({ employeeId, ...employment, currency: "EUR", exchangeRate: 0.93 }),
      ).toEqual([
        expect.objectContaining({
          bases: { lines: 103_226n, socialSecurity: 103_226n, unemploymentInsurance: 0n },
        }),
      ]);
    });

    test("returns an earlier payslip of a retiree without the ALV and with the retiree exemption", async () => {
      const { employeeId, ...employment } = await hire({ bornOn: new Date("1961-01-10") });
      await addPayslip({ ...employment, dates: february });

      expect(await issuedPayslipsOf({ employeeId, ...employment })).toEqual([
        expect.objectContaining({ paysUnemploymentInsurance: false, hasRetireeExemption: true }),
      ]);
    });

    test("skips an earlier payslip without the AHV/IV/EO", async () => {
      const { employeeId, ...employment } = await hire({ bornOn: new Date("2010-06-01") });
      await addPayslip({ ...employment, dates: february });

      expect(await issuedPayslipsOf({ employeeId, ...employment })).toEqual([]);
    });

    test("skips the issued payslip of the same month", async () => {
      const { employeeId, ...employment } = await hire();
      const payslipId = await addPayslip({ ...employment, dates: march });

      expect(await issuedPayslipsBefore({ employeeId, payslipId })).toEqual([]);
    });

    test("skips a later issued payslip", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({
        ...employment,
        dates: { startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") },
      });

      expect(await issuedPayslipsOf({ employeeId, ...employment })).toEqual([]);
    });

    test("returns the payslips of every employment of the employee", async () => {
      const { employeeId, ...first } = await hire({ endOn: january.endOn });
      await addPayslip({ ...first, dates: january });
      const { employeeId: _, ...second } = await hire({ employeeId, startOn: february.startOn });
      await addPayslip({ ...second, dates: february });

      expect(await issuedPayslipsOf({ employeeId, ...second })).toHaveLength(2);
    });

    test("skips an earlier draft", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({ ...employment, dates: february, issued: false });

      expect(await issuedPayslipsOf({ employeeId, ...employment })).toEqual([]);
    });

    test("skips a payslip of the previous year", async () => {
      const { employeeId, ...employment } = await hire();
      await addPayslip({
        ...employment,
        dates: { startOn: new Date("2025-12-01"), endOn: new Date("2025-12-31") },
      });

      expect(await issuedPayslipsOf({ employeeId, ...employment })).toEqual([]);
    });

    test("skips the payslips of another employee", async () => {
      const { employeeId: _, ...other } = await hire();
      await addPayslip({ ...other, dates: february });
      const employee = await hire();

      expect(await issuedPayslipsOf(employee)).toEqual([]);
    });
  });

  describe("splitContributions", () => {
    const contribution = ({
      base = 100_000n,
      annualMaxSalary = null,
      smallSalaryAnnualLimit = 250_000n,
      hasSmallSalaryExemption = true,
    }: {
      base?: bigint;
      annualMaxSalary?: Nullable<bigint>;
      smallSalaryAnnualLimit?: Nullable<bigint>;
      hasSmallSalaryExemption?: boolean;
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
        annualMaxSalary,
        smallSalaryAnnualLimit,
      },
      base,
      hasRetireeExemption: false,
      hasSmallSalaryExemption,
    });

    const issuedPayslip = (lines: bigint) => ({
      employmentId: crypto.randomUUID(),
      bases: { lines, socialSecurity: 0n, unemploymentInsurance: 0n },
      paysUnemploymentInsurance: true,
      hasRetireeExemption: false,
    });

    test("returns nothing without contributions", () => {
      expect(splitContributions({ contributions: [], issuedPayslips: [] })).toEqual([
        [],
        [],
        [],
        [],
      ]);
    });

    test("keeps a contribution without the small salary exemption nor maximum as it is", () => {
      const ahv = contribution({ hasSmallSalaryExemption: false });

      expect(splitContributions({ contributions: [ahv], issuedPayslips: [] })).toEqual([
        [ahv],
        [],
        [],
        [],
      ]);
    });

    test("keeps a contribution of a rate without a yearly limit as it is", () => {
      const ahv = contribution({ smallSalaryAnnualLimit: null });

      expect(splitContributions({ contributions: [ahv], issuedPayslips: [] })).toEqual([
        [ahv],
        [],
        [],
        [],
      ]);
    });

    test("exempts a contribution while the year stays under the small salary limit", () => {
      const ahv = contribution({});

      expect(splitContributions({ contributions: [ahv], issuedPayslips: [] })).toEqual([
        [],
        [],
        [],
        [ahv],
      ]);
    });

    test("exempts a contribution while the year stays at the small salary limit", () => {
      const ahv = contribution({ base: 50_000n });

      expect(
        splitContributions({ contributions: [ahv], issuedPayslips: [issuedPayslip(200_000n)] }),
      ).toEqual([[], [], [], [ahv]]);
    });

    test("puts a contribution apart once the year goes above the small salary limit", () => {
      const ahv = contribution({});

      expect(
        splitContributions({ contributions: [ahv], issuedPayslips: [issuedPayslip(200_000n)] }),
      ).toEqual([[], [ahv], [], []]);
    });

    test("puts a contribution of a rate with a yearly maximum salary apart with its maximum", () => {
      const alv = contribution({ annualMaxSalary: 14_820_000n, hasSmallSalaryExemption: false });

      expect(splitContributions({ contributions: [alv], issuedPayslips: [] })).toEqual([
        [],
        [],
        [{ contribution: alv, annualMaxSalary: 14_820_000n }],
        [],
      ]);
    });

    test("puts a contribution with a maximum apart once the year goes above the small salary limit", () => {
      const alv = contribution({ annualMaxSalary: 14_820_000n });

      expect(
        splitContributions({ contributions: [alv], issuedPayslips: [issuedPayslip(200_000n)] }),
      ).toEqual([[], [], [{ contribution: alv, annualMaxSalary: 14_820_000n }], []]);
    });

    test("exempts a contribution with a maximum while the year stays under the small salary limit", () => {
      const alv = contribution({ annualMaxSalary: 14_820_000n });

      expect(splitContributions({ contributions: [alv], issuedPayslips: [] })).toEqual([
        [],
        [],
        [],
        [alv],
      ]);
    });
  });
});
