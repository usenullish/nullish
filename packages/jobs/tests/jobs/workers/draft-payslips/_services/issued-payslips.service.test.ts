import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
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
import { IssuedPayslipsService } from "../../../../../src/jobs/workers/draft-payslips/_services/issued-payslips.service";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const statutoryContributions = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryContributionRates =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;

const february = { startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") };
const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const service = IssuedPayslipsService.create();

describe("IssuedPayslipsService", () => {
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

  const hire = async ({ startOn = new Date("2025-01-01") }: { startOn?: Date } = {}) => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId, positionId } = await createEmployment({
      db,
      organizationId,
      employeeId,
      startOn,
      endOn: null,
    });
    return { employeeId, employmentId, positionId, startOn };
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
    const [rate] = await db
      .select({ id: statutoryContributionRates.id })
      .from(statutoryContributionRates)
      .where(
        and(
          eq(statutoryContributionRates.contribution, contribution),
          isNull(statutoryContributionRates.endOn),
        ),
      );
    await db.insert(statutoryContributions).values(
      [PayslipContributionPayer.EMPLOYEE, PayslipContributionPayer.EMPLOYER].map((payer) => ({
        organizationId,
        payslipId,
        statutoryContributionRateId: rate?.id ?? "",
        payer,
        base,
      })),
    );
  };

  const addIssuedPayslip = async ({
    employmentId,
    positionId,
    salary,
    socialSecurityBase,
    unemploymentInsuranceBase,
  }: {
    employmentId: string;
    positionId: string;
    salary: bigint;
    socialSecurityBase?: bigint;
    unemploymentInsuranceBase?: bigint;
  }) => {
    const payslipId = await createPayslip({
      db,
      organizationId,
      batchId: await createBatch({ db, organizationId, ...february }),
      employmentId,
      positionId,
      ...february,
    });
    await db.insert(payslipLines).values({
      organizationId,
      payslipId,
      wageTypeId: monthlySalaryId,
      quantity: 1,
      unitPrice: salary,
    });
    if (socialSecurityBase !== undefined) {
      await addBase({
        payslipId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        base: socialSecurityBase,
      });
    }
    if (unemploymentInsuranceBase !== undefined) {
      await addBase({
        payslipId,
        contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        base: unemploymentInsuranceBase,
      });
    }
    await db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, payslipId));
  };

  const marchPayslip = async ({
    employeeId,
    employmentId,
    positionId,
    startOn,
  }: {
    employeeId: string;
    employmentId: string;
    positionId: string;
    startOn: Date;
  }) => ({
    id: await createPayslip({
      db,
      organizationId,
      batchId: await createBatch({ db, organizationId, ...march }),
      employmentId,
      positionId,
      ...march,
    }),
    employmentId,
    employeeId,
    ...march,
    employmentStartOn: startOn,
  });

  const contribution = ({
    payslip,
    contribution,
    base,
    hasSmallSalaryExemption = true,
  }: {
    payslip: Awaited<ReturnType<typeof marchPayslip>>;
    contribution: StatutoryContribution;
    base: bigint;
    hasSmallSalaryExemption?: boolean;
  }) => ({
    organizationId,
    payslip,
    rate: {
      id: crypto.randomUUID(),
      contribution,
      payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
      retireeAnnualExemption: null,
      annualMaxSalary:
        contribution === StatutoryContribution.UNEMPLOYMENT_INSURANCE ? 14_820_000n : null,
      smallSalaryAnnualLimit: 250_000n,
    },
    base,
    hasRetireeExemption: false,
    hasSmallSalaryExemption,
  });

  const compute = ({
    payslip,
    contributions,
  }: {
    payslip: Awaited<ReturnType<typeof marchPayslip>>;
    contributions: ReturnType<typeof contribution>[];
  }) =>
    db.transaction(async (tx) => {
      await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
      const computed = await service.compute({ tx, payslip, contributions });
      return computed.map(({ rate, base }) => ({ contribution: rate.contribution, base }));
    });

  const ahvAndAlv = ({
    payslip,
    base,
    hasSmallSalaryExemption,
  }: {
    payslip: Awaited<ReturnType<typeof marchPayslip>>;
    base: bigint;
    hasSmallSalaryExemption?: boolean;
  }) =>
    [StatutoryContribution.SOCIAL_SECURITY, StatutoryContribution.UNEMPLOYMENT_INSURANCE].map(
      (type) => contribution({ payslip, contribution: type, base, hasSmallSalaryExemption }),
    );

  test("charges nothing on a salary of the year under the small salary limit", async () => {
    const employment = await hire();
    const payslip = await marchPayslip(employment);

    expect(
      await compute({ payslip, contributions: ahvAndAlv({ payslip, base: 100_000n }) }),
    ).toEqual([]);
  });

  test("charges a salary under the small salary limit without the small salary exemption", async () => {
    const employment = await hire();
    const payslip = await marchPayslip(employment);

    expect(
      await compute({
        payslip,
        contributions: ahvAndAlv({ payslip, base: 100_000n, hasSmallSalaryExemption: false }),
      }),
    ).toEqual([
      { contribution: StatutoryContribution.SOCIAL_SECURITY, base: 100_000n },
      { contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE, base: 100_000n },
    ]);
  });

  test("catches up the year in the month the salary goes above the small salary limit", async () => {
    const employment = await hire();
    await addIssuedPayslip({ ...employment, salary: 200_000n });
    const payslip = await marchPayslip(employment);

    expect(
      await compute({ payslip, contributions: ahvAndAlv({ payslip, base: 100_000n }) }),
    ).toEqual([
      { contribution: StatutoryContribution.SOCIAL_SECURITY, base: 300_000n },
      { contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE, base: 300_000n },
    ]);
  });

  test("catches up the ALV base capped in an earlier month", async () => {
    const employment = await hire({ startOn: february.startOn });
    await addIssuedPayslip({
      ...employment,
      salary: 2_000_000n,
      socialSecurityBase: 2_000_000n,
      unemploymentInsuranceBase: 1_235_000n,
    });
    const payslip = await marchPayslip(employment);

    expect(
      await compute({ payslip, contributions: ahvAndAlv({ payslip, base: 500_000n }) }),
    ).toEqual([
      { contribution: StatutoryContribution.SOCIAL_SECURITY, base: 500_000n },
      { contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE, base: 1_235_000n },
    ]);
  });
});
