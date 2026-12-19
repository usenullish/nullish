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
  wageTypeIdByCode,
  TEST_USER_ID,
} from "../../../../_test-utils";
import { listIssuedOrganizationContributions } from "../../../../../src/jobs/workers/draft-payslips/_helpers/issued-organization-contributions";

const chf = (amount: number): bigint => BigInt(amount) * 100n;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const organizationContributions = DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema;
const organizationContributionRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

const january = { startOn: new Date("2026-01-01"), endOn: new Date("2026-01-31") };
const february = { startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") };
const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

describe("issued organization contributions helpers", () => {
  describe("listIssuedOrganizationContributions", () => {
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

    const hire = async () => {
      const employeeId = await createEmployee({ db, organizationId });
      return await createEmployment({
        db,
        organizationId,
        employeeId,
        startOn: new Date("2025-01-01"),
        endOn: null,
      });
    };

    const addRate = async ({
      contribution = OrganizationContribution.SICKNESS_INSURANCE,
      code = "A1",
      payer = ContributionPayer.EMPLOYEE_AND_EMPLOYER,
    }: {
      contribution?: OrganizationContribution;
      code?: Nullable<string>;
      payer?: ContributionPayer;
    } = {}) => {
      const [rate] = await db
        .insert(organizationContributionRates)
        .values({
          organizationId,
          contribution,
          code,
          startOn: new Date("2026-01-01"),
          payer,
          rate: 1,
          annualMaxSalary: chf(300_000),
        })
        .returning();
      return rate?.id ?? "";
    };

    const addPayslip = async ({
      employmentId,
      positionId,
      dates,
      salary = chf(10_000),
      contributions = [],
      issued = true,
      currency = "CHF",
      exchangeRate = 1,
    }: {
      employmentId: string;
      positionId: string;
      dates: { startOn: Date; endOn: Date };
      salary?: bigint;
      contributions?: { rateId: string; base: bigint; payers?: PayslipContributionPayer[] }[];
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
      for (const {
        rateId,
        base,
        payers = [PayslipContributionPayer.EMPLOYEE, PayslipContributionPayer.EMPLOYER],
      } of contributions) {
        await db.insert(organizationContributions).values(
          payers.map((payer) => ({
            organizationId,
            payslipId,
            organizationContributionRateId: rateId,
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

    const list = (payslipId: string) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
        return listIssuedOrganizationContributions({ tx, payslipIds: [payslipId] });
      });

    test("adds up the lines and the bases of the earlier issued payslips of the contract", async () => {
      const { employmentId, positionId } = await hire();
      const rateId = await addRate();
      await addPayslip({
        employmentId,
        positionId,
        dates: january,
        contributions: [{ rateId, base: chf(1_750) }],
      });
      await addPayslip({
        employmentId,
        positionId,
        dates: february,
        contributions: [{ rateId, base: chf(1_750) }],
      });
      const payslipId = await addPayslip({ employmentId, positionId, dates: march, issued: false });

      expect(await list(payslipId)).toEqual([
        {
          payslipId,
          contribution: OrganizationContribution.SICKNESS_INSURANCE,
          code: "A1",
          bases: { lines: chf(20_000), contribution: chf(3_500) },
        },
      ]);
    });

    test("counts the lines and the base once when the employee and the employer have their own rate", async () => {
      const { employmentId, positionId } = await hire();
      const employeeRateId = await addRate({ payer: ContributionPayer.EMPLOYEE });
      const employerRateId = await addRate({ payer: ContributionPayer.EMPLOYER });
      await addPayslip({
        employmentId,
        positionId,
        dates: february,
        contributions: [
          {
            rateId: employeeRateId,
            base: chf(1_750),
            payers: [PayslipContributionPayer.EMPLOYEE],
          },
          {
            rateId: employerRateId,
            base: chf(1_750),
            payers: [PayslipContributionPayer.EMPLOYER],
          },
        ],
      });
      const payslipId = await addPayslip({ employmentId, positionId, dates: march, issued: false });

      expect(await list(payslipId)).toEqual([
        expect.objectContaining({
          code: "A1",
          bases: { lines: chf(10_000), contribution: chf(1_750) },
        }),
      ]);
    });

    test("counts the lines once when the bases of the employee and the employer differ", async () => {
      const { employmentId, positionId } = await hire();
      const rateId = await addRate();
      await addPayslip({
        employmentId,
        positionId,
        dates: february,
        contributions: [
          { rateId, base: chf(1_750), payers: [PayslipContributionPayer.EMPLOYEE] },
          { rateId, base: chf(1_500), payers: [PayslipContributionPayer.EMPLOYER] },
        ],
      });
      const payslipId = await addPayslip({ employmentId, positionId, dates: march, issued: false });

      expect(await list(payslipId)).toEqual([
        expect.objectContaining({ bases: { lines: chf(10_000), contribution: chf(1_750) } }),
      ]);
    });

    test("adds up the amounts of earlier payslips in other currencies in the currency of the payslip", async () => {
      const { employmentId, positionId } = await hire();
      const rateId = await addRate();
      await addPayslip({
        employmentId,
        positionId,
        dates: january,
        salary: 100_000n,
        contributions: [{ rateId, base: 93_000n }],
      });
      await addPayslip({
        employmentId,
        positionId,
        dates: february,
        salary: 100_000n,
        contributions: [{ rateId, base: 100_000n }],
        currency: "EUR",
        exchangeRate: 0.96,
      });
      const payslipId = await addPayslip({
        employmentId,
        positionId,
        dates: march,
        issued: false,
        currency: "EUR",
        exchangeRate: 0.93,
      });

      expect(await list(payslipId)).toEqual([
        expect.objectContaining({ bases: { lines: 210_753n, contribution: 203_226n } }),
      ]);
    });

    test("returns each contract on its own", async () => {
      const { employmentId, positionId } = await hire();
      const first = await addRate({ code: "A1" });
      const second = await addRate({ code: "A2" });
      await addPayslip({
        employmentId,
        positionId,
        dates: february,
        contributions: [
          { rateId: first, base: chf(10_000) },
          { rateId: second, base: chf(1_750) },
        ],
      });
      const payslipId = await addPayslip({ employmentId, positionId, dates: march, issued: false });

      expect(
        (await list(payslipId))
          .map(({ code, bases }) => ({ code, bases }))
          .toSorted((a, b) => (a.code ?? "").localeCompare(b.code ?? "")),
      ).toEqual([
        { code: "A1", bases: { lines: chf(10_000), contribution: chf(10_000) } },
        { code: "A2", bases: { lines: chf(10_000), contribution: chf(1_750) } },
      ]);
    });

    test("skips the draft payslips", async () => {
      const { employmentId, positionId } = await hire();
      const rateId = await addRate();
      await addPayslip({
        employmentId,
        positionId,
        dates: february,
        contributions: [{ rateId, base: chf(1_750) }],
        issued: false,
      });
      const payslipId = await addPayslip({ employmentId, positionId, dates: march, issued: false });

      expect(await list(payslipId)).toEqual([]);
    });

    test("skips the payslips of another employment", async () => {
      const other = await hire();
      const { employmentId, positionId } = await hire();
      const rateId = await addRate();
      await addPayslip({
        ...other,
        dates: february,
        contributions: [{ rateId, base: chf(1_750) }],
      });
      const payslipId = await addPayslip({ employmentId, positionId, dates: march, issued: false });

      expect(await list(payslipId)).toEqual([]);
    });

    test("skips the payslips of the previous year", async () => {
      const { employmentId, positionId } = await hire();
      const rateId = await addRate();
      await addPayslip({
        employmentId,
        positionId,
        dates: { startOn: new Date("2025-12-01"), endOn: new Date("2025-12-31") },
        contributions: [{ rateId, base: chf(1_750) }],
      });
      const payslipId = await addPayslip({ employmentId, positionId, dates: march, issued: false });

      expect(await list(payslipId)).toEqual([]);
    });

    test("skips the payslips without the contract", async () => {
      const { employmentId, positionId } = await hire();
      await addPayslip({ employmentId, positionId, dates: february });
      const payslipId = await addPayslip({ employmentId, positionId, dates: march, issued: false });

      expect(await list(payslipId)).toEqual([]);
    });
  });
});
