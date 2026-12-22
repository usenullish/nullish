import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  ContributionPayer,
  DbSchema,
  IndividualContribution,
  OrganizationContribution,
  PayslipContributionPayer,
  PayslipStatus,
  StatutoryContribution,
  WageRecurrence,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import {
  createBatch,
  createEmployee,
  createEmployment,
  createIndividualContributionAmount,
  createOrganization,
  createWage,
  resetDb,
  seedUser,
  TEST_USER_ID,
  wageTypeIdByCode,
} from "../../../../_test-utils";
import { DraftPayslipsWorker } from "../../../../../src/jobs/workers/draft-payslips/worker";
import {
  issuePayslips,
  sumIndividualContributions,
  sumLines,
  sumOrganizationContributions,
  sumStatutoryAdminCosts,
  sumStatutoryContributions,
  sumToPay,
} from "../../../../../src/jobs/workers/issue-payslips/_helpers/payslips";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;
const organizationContributionRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const statutoryAdminCostRates =
  DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;

describe("payslips helpers", () => {
  let organizationId: string;
  let monthlySalaryId: string;
  let batchId: string;

  const chf = { currency: "CHF", exchangeRate: 1 };
  const eur = { currency: "EUR", exchangeRate: 0.9302 };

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
    batchId = await createBatch({ db, organizationId });
  });

  const hire = async ({
    unitPrice,
    currency = "CHF",
  }: {
    unitPrice: bigint;
    currency?: string;
  }) => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId } = await createEmployment({
      db,
      organizationId,
      employeeId,
      startOn: new Date("2025-01-01"),
    });
    await createWage({
      db,
      organizationId,
      employmentId,
      wageTypeId: monthlySalaryId,
      unitPrice,
      currency,
    });
    return { employmentId };
  };

  const draft = (id: string = batchId) =>
    DraftPayslipsWorker.create({
      db,
      payload: {
        userId: TEST_USER_ID,
        batchId: id,
        exchangeRates: [{ currency: eur.currency, exchangeRate: eur.exchangeRate }],
      },
    }).draft();

  const accountIdOfWageType = async (id: string): Promise<string> => {
    const [row] = await db
      .select({ accountId: wageTypes.accountId })
      .from(wageTypes)
      .where(eq(wageTypes.id, id));
    assertNonNullish(row);
    return row.accountId;
  };

  const issueDrafts = () =>
    db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.batchId, batchId));

  const draftOtherBatch = async () => {
    const otherBatchId = await createBatch({
      db,
      organizationId,
      startOn: new Date("2026-04-01"),
      endOn: new Date("2026-04-30"),
    });
    await draft(otherBatchId);
  };

  describe("sumLines", () => {
    test("sums the lines of the drafts on the account of their wage type", async () => {
      await hire({ unitPrice: 600_000n });
      await hire({ unitPrice: 400_000n });
      await draft();

      const lines = await db.transaction((tx) => sumLines({ tx, batchId }));

      expect(lines).toEqual([
        {
          accountId: await accountIdOfWageType(monthlySalaryId),
          kind: WageTypeKind.EARNING,
          ...chf,
          amount: 1_000_000n,
        },
      ]);
    });

    test("keeps the earnings and the deductions apart", async () => {
      const deductionId = await wageTypeIdByCode({ db, organizationId, code: "2050" });
      const { employmentId } = await hire({ unitPrice: 600_000n });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: deductionId,
        startOn: new Date("2026-03-15"),
        endOn: new Date("2026-03-15"),
        unitPrice: 20_000n,
        recurrence: WageRecurrence.ONE_TIME,
      });
      await draft();

      const lines = await db.transaction((tx) => sumLines({ tx, batchId }));

      expect(lines).toHaveLength(2);
      expect(lines).toEqual(
        expect.arrayContaining([
          {
            accountId: await accountIdOfWageType(monthlySalaryId),
            kind: WageTypeKind.EARNING,
            ...chf,
            amount: 600_000n,
          },
          {
            accountId: await accountIdOfWageType(deductionId),
            kind: WageTypeKind.DEDUCTION,
            ...chf,
            amount: 20_000n,
          },
        ]),
      );
    });

    test("keeps the currencies apart", async () => {
      await hire({ unitPrice: 600_000n });
      await hire({ unitPrice: 600_000n, currency: eur.currency });
      await draft();

      const lines = await db.transaction((tx) => sumLines({ tx, batchId }));

      const accountId = await accountIdOfWageType(monthlySalaryId);
      expect(lines).toHaveLength(2);
      expect(lines).toEqual(
        expect.arrayContaining([
          { accountId, kind: WageTypeKind.EARNING, ...chf, amount: 600_000n },
          { accountId, kind: WageTypeKind.EARNING, ...eur, amount: 600_000n },
        ]),
      );
    });

    test("ignores the issued payslips", async () => {
      await hire({ unitPrice: 600_000n });
      await draft();
      await issueDrafts();

      expect(await db.transaction((tx) => sumLines({ tx, batchId }))).toEqual([]);
    });

    test("ignores the payslips of another batch", async () => {
      await hire({ unitPrice: 600_000n });
      await draft();
      await draftOtherBatch();

      const lines = await db.transaction((tx) => sumLines({ tx, batchId }));

      expect(lines.map(({ amount }) => amount)).toEqual([600_000n]);
    });
  });

  describe("sumStatutoryContributions", () => {
    test("sums the AHV/IV/EO and the ALV of the drafts per payer", async () => {
      await hire({ unitPrice: 600_000n });
      await hire({ unitPrice: 400_000n });
      await draft();

      const contributions = await db.transaction((tx) =>
        sumStatutoryContributions({ tx, batchId }),
      );

      expect(contributions).toHaveLength(4);
      expect(contributions).toEqual(
        expect.arrayContaining([
          {
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            ...chf,
            amount: 53_000n,
          },
          {
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYER,
            ...chf,
            amount: 53_000n,
          },
          {
            contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
            payer: PayslipContributionPayer.EMPLOYEE,
            ...chf,
            amount: 11_000n,
          },
          {
            contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
            payer: PayslipContributionPayer.EMPLOYER,
            ...chf,
            amount: 11_000n,
          },
        ]),
      );
    });

    test("keeps the currencies apart", async () => {
      await hire({ unitPrice: 600_000n });
      await hire({ unitPrice: 600_000n, currency: eur.currency });
      await draft();

      const contributions = await db.transaction((tx) =>
        sumStatutoryContributions({ tx, batchId }),
      );

      expect(contributions).toHaveLength(8);
      expect(contributions).toEqual(
        expect.arrayContaining([
          {
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            ...chf,
            amount: 31_800n,
          },
          {
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            ...eur,
            amount: 31_800n,
          },
        ]),
      );
    });

    test("ignores the issued payslips", async () => {
      await hire({ unitPrice: 600_000n });
      await draft();
      await issueDrafts();

      expect(await db.transaction((tx) => sumStatutoryContributions({ tx, batchId }))).toEqual([]);
    });

    test("ignores the payslips of another batch", async () => {
      await hire({ unitPrice: 600_000n });
      await draft();
      await draftOtherBatch();

      const contributions = await db.transaction((tx) =>
        sumStatutoryContributions({ tx, batchId }),
      );

      expect(contributions).toHaveLength(4);
      expect(contributions.reduce((total, { amount }) => total + amount, 0n)).toBe(76_800n);
    });
  });

  describe("sumStatutoryAdminCosts", () => {
    test("sums the admin costs of the drafts", async () => {
      await db.insert(statutoryAdminCostRates).values({
        organizationId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
      });
      await hire({ unitPrice: 600_000n });
      await hire({ unitPrice: 400_000n });
      await draft();

      const adminCosts = await db.transaction((tx) => sumStatutoryAdminCosts({ tx, batchId }));

      expect(adminCosts).toEqual([
        { contribution: StatutoryContribution.SOCIAL_SECURITY, ...chf, amount: 2_700n },
      ]);
    });

    test("returns nothing without an admin cost rate", async () => {
      await hire({ unitPrice: 600_000n });
      await draft();

      expect(await db.transaction((tx) => sumStatutoryAdminCosts({ tx, batchId }))).toEqual([]);
    });
  });

  describe("sumOrganizationContributions", () => {
    test("sums the family allowance of the drafts per payer", async () => {
      await db.insert(organizationContributionRates).values({
        organizationId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
        rate: 1,
      });
      const first = await hire({ unitPrice: 600_000n });
      const second = await hire({ unitPrice: 400_000n });
      await db.insert(employmentContributions).values([
        {
          organizationId,
          employmentId: first.employmentId,
          contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        },
        {
          organizationId,
          employmentId: second.employmentId,
          contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        },
      ]);
      await draft();

      const contributions = await db.transaction((tx) =>
        sumOrganizationContributions({ tx, batchId }),
      );

      expect(contributions).toHaveLength(2);
      expect(contributions).toEqual(
        expect.arrayContaining([
          {
            contribution: OrganizationContribution.FAMILY_ALLOWANCE,
            payer: PayslipContributionPayer.EMPLOYEE,
            ...chf,
            amount: 10_000n,
          },
          {
            contribution: OrganizationContribution.FAMILY_ALLOWANCE,
            payer: PayslipContributionPayer.EMPLOYER,
            ...chf,
            amount: 10_000n,
          },
        ]),
      );
    });

    test("returns nothing without organization contributions", async () => {
      await hire({ unitPrice: 600_000n });
      await draft();

      expect(await db.transaction((tx) => sumOrganizationContributions({ tx, batchId }))).toEqual(
        [],
      );
    });
  });

  describe("sumIndividualContributions", () => {
    test("sums the occupational pension of the drafts per payer", async () => {
      const first = await hire({ unitPrice: 600_000n });
      const second = await hire({ unitPrice: 400_000n });
      await createIndividualContributionAmount({
        db,
        organizationId,
        employmentId: first.employmentId,
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
        amount: 30_000n,
      });
      await createIndividualContributionAmount({
        db,
        organizationId,
        employmentId: second.employmentId,
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
        amount: 20_000n,
      });
      await draft();

      const contributions = await db.transaction((tx) =>
        sumIndividualContributions({ tx, batchId }),
      );

      expect(contributions).toHaveLength(2);
      expect(contributions).toEqual(
        expect.arrayContaining([
          {
            contribution: IndividualContribution.OCCUPATIONAL_PENSION,
            payer: PayslipContributionPayer.EMPLOYEE,
            ...chf,
            amount: 50_000n,
          },
          {
            contribution: IndividualContribution.OCCUPATIONAL_PENSION,
            payer: PayslipContributionPayer.EMPLOYER,
            ...chf,
            amount: 50_000n,
          },
        ]),
      );
    });

    test("returns nothing without individual contributions", async () => {
      await hire({ unitPrice: 600_000n });
      await draft();

      expect(await db.transaction((tx) => sumIndividualContributions({ tx, batchId }))).toEqual([]);
    });
  });

  describe("sumToPay", () => {
    test("sums the amounts to pay of the drafts", async () => {
      await hire({ unitPrice: 600_000n });
      await hire({ unitPrice: 400_000n });
      await draft();

      const toPay = await db.transaction((tx) => sumToPay({ tx, batchId }));

      expect(toPay).toEqual([{ ...chf, amount: 936_000n }]);
    });

    test("keeps the currencies apart", async () => {
      await hire({ unitPrice: 600_000n });
      await hire({ unitPrice: 600_000n, currency: eur.currency });
      await draft();

      const toPay = await db.transaction((tx) => sumToPay({ tx, batchId }));

      expect(toPay).toHaveLength(2);
      expect(toPay).toEqual(
        expect.arrayContaining([
          { ...chf, amount: 561_600n },
          { ...eur, amount: 561_600n },
        ]),
      );
    });

    test("ignores the issued payslips", async () => {
      await hire({ unitPrice: 600_000n });
      await draft();
      await issueDrafts();

      expect(await db.transaction((tx) => sumToPay({ tx, batchId }))).toEqual([]);
    });

    test("ignores the payslips of another batch", async () => {
      await hire({ unitPrice: 600_000n });
      await draft();
      await draftOtherBatch();

      expect(await db.transaction((tx) => sumToPay({ tx, batchId }))).toEqual([
        { ...chf, amount: 561_600n },
      ]);
    });
  });

  describe("issuePayslips", () => {
    const statusesOfBatch = (id: string = batchId) =>
      db.select({ status: payslips.status }).from(payslips).where(eq(payslips.batchId, id));

    test("issues the draft payslips of the batch", async () => {
      await hire({ unitPrice: 600_000n });
      await hire({ unitPrice: 400_000n });
      await draft();

      await db.transaction((tx) => issuePayslips({ tx, batchId }));

      expect(await statusesOfBatch()).toEqual([
        { status: PayslipStatus.ISSUED },
        { status: PayslipStatus.ISSUED },
      ]);
    });

    test("leaves the draft payslips of another batch", async () => {
      await hire({ unitPrice: 600_000n });
      const otherBatchId = await createBatch({
        db,
        organizationId,
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });
      await draft(otherBatchId);

      await db.transaction((tx) => issuePayslips({ tx, batchId }));

      expect(await statusesOfBatch(otherBatchId)).toEqual([{ status: PayslipStatus.DRAFT }]);
    });

    test("does nothing for a batch without payslip", async () => {
      await expect(db.transaction((tx) => issuePayslips({ tx, batchId }))).resolves.toBeUndefined();
    });
  });
});
