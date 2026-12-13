import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import type { Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  ContributionPayer,
  DbSchema,
  OrganizationContribution,
  PayslipContributionPayer,
  PayslipStatus,
} from "@usenullish/nullish-schema/db";
import { eq, sql } from "drizzle-orm";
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
import { OrganizationContributionsService } from "../../../../../src/jobs/workers/draft-payslips/_services/organization-contributions.service";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const organizationContributions = DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema;
const organizationContributionRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;

const february = { startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") };
const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const service = OrganizationContributionsService.create();

describe("OrganizationContributionsService", () => {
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

  const insured = async ({
    startOn = new Date("2025-01-01"),
    annualMinSalary = null,
    annualMaxSalary = null,
  }: {
    startOn?: Date;
    annualMinSalary?: Nullable<bigint>;
    annualMaxSalary?: Nullable<bigint>;
  } = {}) => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId, positionId } = await createEmployment({
      db,
      organizationId,
      employeeId,
      startOn,
      endOn: null,
    });
    await db.insert(employmentContributions).values({
      organizationId,
      employmentId,
      contribution: OrganizationContribution.SICKNESS_INSURANCE,
      code: "A1",
    });
    const [rate] = await db
      .insert(organizationContributionRates)
      .values({
        organizationId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 1,
        annualMinSalary,
        annualMaxSalary,
      })
      .returning();
    return { employmentId, positionId, rateId: rate?.id ?? "" };
  };

  const addPayslip = async ({
    employmentId,
    positionId,
    dates,
    salary,
    charged,
  }: {
    employmentId: string;
    positionId: string;
    dates: { startOn: Date; endOn: Date };
    salary: bigint;
    charged?: { rateId: string; base: bigint };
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
    if (charged !== undefined) {
      await db.insert(organizationContributions).values({
        organizationId,
        payslipId,
        organizationContributionRateId: charged.rateId,
        payer: PayslipContributionPayer.EMPLOYER,
        base: charged.base,
      });
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.id, payslipId));
    }
    return payslipId;
  };

  const basesOf = (payslipId: string) =>
    db.transaction(async (tx) => {
      await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
      const contributions = await service.compute({ tx, payslipIds: [payslipId] });
      return contributions.map(({ base }) => base);
    });

  test("keeps the base of a rate without minimum and maximum", async () => {
    const { employmentId, positionId } = await insured();
    const payslipId = await addPayslip({
      employmentId,
      positionId,
      dates: march,
      salary: 1_000_000n,
    });

    expect(await basesOf(payslipId)).toEqual([1_000_000n]);
  });

  test("charges the salary above the minimum after what the earlier payslips were charged", async () => {
    const { employmentId, positionId, rateId } = await insured({
      startOn: february.startOn,
      annualMinSalary: 9_900_000n,
      annualMaxSalary: 30_000_000n,
    });
    await addPayslip({
      employmentId,
      positionId,
      dates: february,
      salary: 1_000_000n,
      charged: { rateId, base: 175_000n },
    });
    const payslipId = await addPayslip({
      employmentId,
      positionId,
      dates: march,
      salary: 1_000_000n,
    });

    expect(await basesOf(payslipId)).toEqual([175_000n]);
  });
});
