import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { asc, eq } from "drizzle-orm";
import type { Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  ContributionAmountMethod,
  ContributionPayer,
  PayslipContributionPayer,
  ContributionPeriodicity,
  DbSchema,
  ExemptionWaiverType,
  OrganizationContribution,
  PayslipStatus,
  StatutoryContribution,
  WageRecurrence,
} from "@usenullish/nullish-schema/db";
import {
  changePosition,
  createBatch,
  createEmployee,
  createEmployeeBankRelation,
  createEmployment,
  createIndividualContributionAmount,
  createOrganization,
  createWage,
  resetDb,
  seedUser,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  wageTypeIdByCode,
} from "../../../_test-utils";
import { DraftPayslipsWorker } from "../../../../src/jobs/workers/draft-payslips/worker";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const batchExchangeRates = DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const individualContributions = DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema;
const statutoryContributions = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryAdminCosts = DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema;
const organizationContributions = DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema;
const organizationContributionRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;
const statutoryAdminCostRates =
  DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;
const statutoryContributionRates =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const employments = DbSchema.Payroll.Employments.EmploymentsSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const exemptionWaivers = DbSchema.Payroll.ExemptionWaivers.ExemptionWaiversSchema;
const accountingSettings = DbSchema.Core.Accounting.AccountingSettingsSchema;

describe("DraftPayslipsWorker", () => {
  let organizationId: string;
  let monthlySalaryId: string;
  let batchId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
    await seedUser({ db, userId: TEST_OTHER_USER_ID });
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

  const draft = ({
    id = batchId,
    userId = TEST_USER_ID,
    exchangeRates = [],
  }: {
    id?: string;
    userId?: string;
    exchangeRates?: { currency: string; exchangeRate: number }[];
  } = {}) =>
    DraftPayslipsWorker.create({ db, payload: { userId, batchId: id, exchangeRates } }).draft();

  const hire = async ({
    startOn = new Date("2025-01-01"),
    endOn = null,
  }: { startOn?: Date; endOn?: Nullable<Date> } = {}) => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId, positionId } = await createEmployment({
      db,
      organizationId,
      employeeId,
      startOn,
      endOn,
    });
    return { employeeId, employmentId, positionId };
  };

  const setBaseCurrency = (baseCurrency: string) =>
    db
      .update(accountingSettings)
      .set({ baseCurrency })
      .where(eq(accountingSettings.organizationId, organizationId));

  const payslipsOfBatch = (id: string = batchId) =>
    db.select().from(payslips).where(eq(payslips.batchId, id));

  const payslipOfEmployment = async (employmentId: string) => {
    const rows = await db.select().from(payslips).where(eq(payslips.employmentId, employmentId));
    expect(rows).toHaveLength(1);
    const [row] = rows;
    return row;
  };

  const linesOfPayslip = (payslipId: string) =>
    db.select().from(lines).where(eq(lines.payslipId, payslipId)).orderBy(asc(lines.unitPrice));

  describe("drafts", () => {
    test("creates a draft for each employment of the month", async () => {
      await hire();
      await hire();

      const result = await draft();

      expect(result.status).toBe("success");
      expect(await payslipsOfBatch()).toHaveLength(2);
    });

    test("creates the drafts as draft in the batch", async () => {
      const { employmentId } = await hire();

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      expect(payslip?.batchId).toBe(batchId);
      expect(payslip?.status).toBe(PayslipStatus.DRAFT);
      expect(payslip?.organizationId).toBe(organizationId);
    });

    test("creates nothing without employments", async () => {
      const result = await draft();

      expect(result.status).toBe("success");
      expect(await payslipsOfBatch()).toHaveLength(0);
    });

    test("skips an employment ended before the month", async () => {
      await hire({ startOn: new Date("2025-01-01"), endOn: new Date("2026-02-28") });

      await draft();

      expect(await payslipsOfBatch()).toHaveLength(0);
    });

    test("skips an employment starting after the month", async () => {
      await hire({ startOn: new Date("2026-04-01") });

      await draft();

      expect(await payslipsOfBatch()).toHaveLength(0);
    });

    test("skips the employments of another organization", async () => {
      const otherOrganizationId = await createOrganization({ db, withAddress: false });
      const employeeId = await createEmployee({ db, organizationId: otherOrganizationId });
      await createEmployment({ db, organizationId: otherOrganizationId, employeeId });

      await draft();

      expect(await payslipsOfBatch()).toHaveLength(0);
    });
  });

  describe("dates", () => {
    test("covers the whole month", async () => {
      const { employmentId } = await hire();

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      expect(payslip?.startOn).toEqual(new Date("2026-03-01"));
      expect(payslip?.endOn).toEqual(new Date("2026-03-31"));
    });

    test("starts on an entry during the month", async () => {
      const { employmentId } = await hire({ startOn: new Date("2026-03-15") });

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      expect(payslip?.startOn).toEqual(new Date("2026-03-15"));
      expect(payslip?.endOn).toEqual(new Date("2026-03-31"));
    });

    test("ends on an exit during the month", async () => {
      const { employmentId } = await hire({ endOn: new Date("2026-03-10") });

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      expect(payslip?.startOn).toEqual(new Date("2026-03-01"));
      expect(payslip?.endOn).toEqual(new Date("2026-03-10"));
    });
  });

  describe("position", () => {
    test("takes the position of the employment", async () => {
      const { employmentId, positionId } = await hire();

      await draft();

      expect((await payslipOfEmployment(employmentId))?.positionId).toBe(positionId);
    });

    test("takes the position at the end of the month when it changes during it", async () => {
      const { employmentId, positionId } = await hire();
      const newPositionId = await changePosition({
        db,
        organizationId,
        employmentId,
        positionId,
        startOn: new Date("2026-03-20"),
      });

      await draft();

      expect((await payslipOfEmployment(employmentId))?.positionId).toBe(newPositionId);
    });

    test("takes the position that ended at the exit", async () => {
      const { employmentId, positionId } = await hire({ endOn: new Date("2026-03-10") });

      await draft();

      expect((await payslipOfEmployment(employmentId))?.positionId).toBe(positionId);
    });
  });

  describe("bank account", () => {
    test("takes the active account of the employee", async () => {
      const { employeeId, employmentId } = await hire();
      const bankRelationId = await createEmployeeBankRelation({ db, organizationId, employeeId });

      await draft();

      expect((await payslipOfEmployment(employmentId))?.bankRelationId).toBe(bankRelationId);
    });

    test("leaves the account empty without one", async () => {
      const { employmentId } = await hire();

      await draft();

      expect((await payslipOfEmployment(employmentId))?.bankRelationId).toBeNull();
    });

    test("ignores a disabled account", async () => {
      const { employeeId, employmentId } = await hire();
      await createEmployeeBankRelation({
        db,
        organizationId,
        employeeId,
        disabledAt: new Date("2026-01-01"),
      });

      await draft();

      expect((await payslipOfEmployment(employmentId))?.bankRelationId).toBeNull();
    });

    test("ignores a disabled account next to the active one", async () => {
      const { employeeId, employmentId } = await hire();
      await createEmployeeBankRelation({
        db,
        organizationId,
        employeeId,
        disabledAt: new Date("2026-01-01"),
      });
      const bankRelationId = await createEmployeeBankRelation({ db, organizationId, employeeId });

      await draft();

      expect((await payslipOfEmployment(employmentId))?.bankRelationId).toBe(bankRelationId);
    });
  });

  describe("lines", () => {
    test("creates a line per wage of the month", async () => {
      const { employmentId } = await hire();
      const childAllowanceId = await wageTypeIdByCode({ db, organizationId, code: "3000" });
      await createWage({ db, organizationId, employmentId, wageTypeId: monthlySalaryId });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: childAllowanceId,
        quantity: 2,
        unitPrice: 21_500n,
      });

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      const rows = await linesOfPayslip(payslip?.id ?? "");
      expect(
        rows.map(({ wageTypeId, quantity, unitPrice, amount }) => ({
          wageTypeId,
          quantity,
          unitPrice,
          amount,
        })),
      ).toEqual([
        { wageTypeId: childAllowanceId, quantity: 2, unitPrice: 21_500n, amount: 43_000n },
        { wageTypeId: monthlySalaryId, quantity: 1, unitPrice: 600_000n, amount: 600_000n },
      ]);
    });

    test("creates no line without wages", async () => {
      const { employmentId } = await hire();

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      expect(await linesOfPayslip(payslip?.id ?? "")).toHaveLength(0);
    });

    test("prorates the wages of an entry during the month on 30 days", async () => {
      const { employmentId } = await hire({ startOn: new Date("2026-03-15") });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2026-03-15"),
      });

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      const [line] = await linesOfPayslip(payslip?.id ?? "");
      expect(line?.unitPrice).toBe(320_000n);
      expect(line?.amount).toBe(320_000n);
    });

    test("prorates the wages of an exit during the month on 30 days", async () => {
      const { employmentId } = await hire({ endOn: new Date("2026-03-10") });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2025-01-01"),
        endOn: new Date("2026-03-10"),
      });

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      const [line] = await linesOfPayslip(payslip?.id ?? "");
      expect(line?.unitPrice).toBe(200_000n);
    });

    test("splits a raise during the month into two prorated lines", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2025-01-01"),
        endOn: new Date("2026-03-19"),
      });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2026-03-20"),
        unitPrice: 660_000n,
      });

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      const rows = await linesOfPayslip(payslip?.id ?? "");
      expect(rows.map(({ unitPrice }) => unitPrice)).toEqual([242_000n, 380_000n]);
    });

    test("pays a one-time wage in full on the payslip of its day", async () => {
      const { employmentId } = await hire();
      const bonusId = await wageTypeIdByCode({ db, organizationId, code: "1210" });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: bonusId,
        startOn: new Date("2026-03-20"),
        endOn: new Date("2026-03-20"),
        unitPrice: 100_000n,
        recurrence: WageRecurrence.ONE_TIME,
      });

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      const [line] = await linesOfPayslip(payslip?.id ?? "");
      expect(line?.unitPrice).toBe(100_000n);
      expect(line?.amount).toBe(100_000n);
    });

    describe("yearly wages", () => {
      const thirteenthSalary = async ({
        employmentId,
        startOn = new Date("2025-12-01"),
      }: {
        employmentId: string;
        startOn?: Date;
      }) =>
        createWage({
          db,
          organizationId,
          employmentId,
          wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1200" }),
          startOn,
          unitPrice: 600_000n,
          recurrence: WageRecurrence.YEARLY,
        });

      const draftMonth = async ({ startOn, endOn }: { startOn: Date; endOn: Date }) =>
        draft({ id: await createBatch({ db, organizationId, startOn, endOn }) });

      const unitPricesOf = async (employmentId: string) => {
        const payslip = await payslipOfEmployment(employmentId);
        return (await linesOfPayslip(payslip?.id ?? "")).map(({ unitPrice }) => unitPrice);
      };

      test("pays a yearly wage in full in December", async () => {
        const { employmentId } = await hire();
        await thirteenthSalary({ employmentId });

        await draftMonth({ startOn: new Date("2026-12-01"), endOn: new Date("2026-12-31") });

        expect(await unitPricesOf(employmentId)).toEqual([600_000n]);
      });

      test("pays the share of the days employed since joining in December", async () => {
        const { employmentId } = await hire({ startOn: new Date("2026-06-01") });
        await thirteenthSalary({ employmentId, startOn: new Date("2026-06-01") });

        await draftMonth({ startOn: new Date("2026-12-01"), endOn: new Date("2026-12-31") });

        expect(await unitPricesOf(employmentId)).toEqual([350_000n]);
      });

      test("pays the share of the days employed on the last payslip of someone leaving", async () => {
        const { employmentId } = await hire({ endOn: new Date("2026-04-30") });
        await thirteenthSalary({ employmentId });

        await draftMonth({ startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") });

        expect(await unitPricesOf(employmentId)).toEqual([200_000n]);
      });

      test("pays nothing before December while the employment goes on", async () => {
        const { employmentId } = await hire();
        await thirteenthSalary({ employmentId });

        await draft();

        expect(await unitPricesOf(employmentId)).toEqual([]);
      });
    });

    test("leaves out the wages of other months", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2025-01-01"),
        endOn: new Date("2026-02-28"),
      });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2026-03-01"),
        unitPrice: 650_000n,
      });

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      const rows = await linesOfPayslip(payslip?.id ?? "");
      expect(rows.map(({ unitPrice }) => unitPrice)).toEqual([650_000n]);
    });

    test("leaves out a wage outside the days of the payslip", async () => {
      const { employmentId } = await hire({ startOn: new Date("2026-03-15") });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-10"),
      });

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      expect(await linesOfPayslip(payslip?.id ?? "")).toHaveLength(0);
    });

    test("puts each wage on the payslip of its employment", async () => {
      const first = await hire();
      const second = await hire();
      await createWage({
        db,
        organizationId,
        employmentId: first.employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 500_000n,
      });
      await createWage({
        db,
        organizationId,
        employmentId: second.employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 700_000n,
      });

      await draft();

      const firstPayslip = await payslipOfEmployment(first.employmentId);
      const secondPayslip = await payslipOfEmployment(second.employmentId);
      expect(
        (await linesOfPayslip(firstPayslip?.id ?? "")).map(({ unitPrice }) => unitPrice),
      ).toEqual([500_000n]);
      expect(
        (await linesOfPayslip(secondPayslip?.id ?? "")).map(({ unitPrice }) => unitPrice),
      ).toEqual([700_000n]);
    });
  });

  describe("currency", () => {
    test("is the base currency at rate one for wages in the base currency", async () => {
      const { employmentId } = await hire();
      await createWage({ db, organizationId, employmentId, wageTypeId: monthlySalaryId });

      await draft();

      const payslip = await payslipOfEmployment(employmentId);
      expect(payslip?.currency).toBe("CHF");
      expect(payslip?.exchangeRate).toBe(1);
    });

    test("is the base currency at rate one without wages", async () => {
      const { employmentId } = await hire();

      await draft({ exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }] });

      const payslip = await payslipOfEmployment(employmentId);
      expect(payslip?.currency).toBe("CHF");
      expect(payslip?.exchangeRate).toBe(1);
    });

    test("is the currency of the wages at the rate of the batch", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        currency: "EUR",
      });

      await draft({ exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }] });

      const payslip = await payslipOfEmployment(employmentId);
      expect(payslip?.currency).toBe("EUR");
      expect(payslip?.exchangeRate).toBe(0.93);
    });

    test("rounds the lines in a foreign currency to the cent", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        quantity: 1.5,
        unitPrice: 100_003n,
        currency: "EUR",
      });

      await draft({ exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }] });

      const payslip = await payslipOfEmployment(employmentId);
      const [line] = await linesOfPayslip(payslip?.id ?? "");
      expect(line?.amount).toBe(150_005n);
    });

    test("is the base currency at rate one when it is not CHF", async () => {
      await setBaseCurrency("EUR");
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        currency: "EUR",
      });

      await draft({ exchangeRates: [{ currency: "CHF", exchangeRate: 1.07 }] });

      const payslip = await payslipOfEmployment(employmentId);
      expect(payslip?.currency).toBe("EUR");
      expect(payslip?.exchangeRate).toBe(1);
    });

    test("is CHF at the rate of the batch when the base currency is not CHF", async () => {
      await setBaseCurrency("EUR");
      const { employmentId } = await hire();
      await createWage({ db, organizationId, employmentId, wageTypeId: monthlySalaryId });

      await draft({ exchangeRates: [{ currency: "CHF", exchangeRate: 1.07 }] });

      const payslip = await payslipOfEmployment(employmentId);
      expect(payslip?.currency).toBe("CHF");
      expect(payslip?.exchangeRate).toBe(1.07);
    });

    test("takes the rate of each currency of the batch", async () => {
      const chf = await hire();
      const eur = await hire();
      const usd = await hire();
      await createWage({
        db,
        organizationId,
        employmentId: chf.employmentId,
        wageTypeId: monthlySalaryId,
      });
      await createWage({
        db,
        organizationId,
        employmentId: eur.employmentId,
        wageTypeId: monthlySalaryId,
        currency: "EUR",
      });
      await createWage({
        db,
        organizationId,
        employmentId: usd.employmentId,
        wageTypeId: monthlySalaryId,
        currency: "USD",
      });

      await draft({
        exchangeRates: [
          { currency: "EUR", exchangeRate: 0.93 },
          { currency: "USD", exchangeRate: 0.8 },
        ],
      });

      expect((await payslipOfEmployment(chf.employmentId))?.exchangeRate).toBe(1);
      expect((await payslipOfEmployment(eur.employmentId))?.exchangeRate).toBe(0.93);
      expect((await payslipOfEmployment(usd.employmentId))?.exchangeRate).toBe(0.8);
    });

    test("fails when the rate of one of the currencies is missing", async () => {
      const eur = await hire();
      const usd = await hire();
      await createWage({
        db,
        organizationId,
        employmentId: eur.employmentId,
        wageTypeId: monthlySalaryId,
        currency: "EUR",
      });
      await createWage({
        db,
        organizationId,
        employmentId: usd.employmentId,
        wageTypeId: monthlySalaryId,
        currency: "USD",
      });

      const result = await draft({ exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }] });

      expect(result.status).toBe("error");
      expect(await payslipsOfBatch()).toHaveLength(0);
    });

    test("fails without a rate for the currency of the wages", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        currency: "EUR",
      });

      const result = await draft();

      expect(result.status).toBe("error");
      expect(await payslipsOfBatch()).toHaveLength(0);
    });
  });

  describe("exchange rates of the batch", () => {
    const eur = { currency: "EUR", exchangeRate: 0.93 };

    const ratesOfBatch = () =>
      db
        .select({
          currency: batchExchangeRates.currency,
          exchangeRate: batchExchangeRates.exchangeRate,
        })
        .from(batchExchangeRates)
        .where(eq(batchExchangeRates.batchId, batchId));

    const hireInEuros = async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        currency: "EUR",
      });
    };

    test("saves the given rates", async () => {
      await hireInEuros();

      await draft({ exchangeRates: [eur] });

      expect(await ratesOfBatch()).toEqual([eur]);
    });

    test("saves the rate of a currency without payslips", async () => {
      await hire();

      await draft({ exchangeRates: [eur] });

      expect(await ratesOfBatch()).toEqual([eur]);
    });

    test("saves no rate for the base currency", async () => {
      await hire();

      await draft({ exchangeRates: [{ currency: "CHF", exchangeRate: 1 }] });

      expect(await ratesOfBatch()).toEqual([]);
    });

    test("keeps the rate for the payslips added later", async () => {
      await hireInEuros();
      await draft({ exchangeRates: [eur] });
      await hireInEuros();

      const result = await draft({ exchangeRates: [eur] });

      expect(result.status).toBe("success");
      expect(await payslipsOfBatch()).toHaveLength(2);
      expect(await ratesOfBatch()).toEqual([eur]);
    });

    test("replaces the rate once the payslips of the batch are deleted", async () => {
      await hireInEuros();
      await draft({ exchangeRates: [eur] });
      await db.delete(payslips).where(eq(payslips.batchId, batchId));

      await draft({ exchangeRates: [{ ...eur, exchangeRate: 0.96 }] });

      expect(await ratesOfBatch()).toEqual([{ ...eur, exchangeRate: 0.96 }]);
    });

    test("fails with another rate than the payslips of the batch", async () => {
      await hireInEuros();
      await draft({ exchangeRates: [eur] });
      await hireInEuros();

      const result = await draft({ exchangeRates: [{ ...eur, exchangeRate: 0.96 }] });

      expect(result.status).toBe("error");
      expect(await payslipsOfBatch()).toHaveLength(1);
      expect(await ratesOfBatch()).toEqual([eur]);
    });

    test("saves no rate when the drafting fails", async () => {
      await hireInEuros();

      const result = await draft({ exchangeRates: [{ currency: "USD", exchangeRate: 0.8 }] });

      expect(result.status).toBe("error");
      expect(await ratesOfBatch()).toEqual([]);
    });
  });

  describe("individual contributions", () => {
    const addAmount = ({
      employmentId,
      code,
      startOn,
      endOn,
      payer,
      amount,
      periodicity,
    }: {
      employmentId: string;
      code?: Nullable<string>;
      startOn?: Date;
      endOn?: Nullable<Date>;
      payer?: ContributionPayer;
      amount?: bigint;
      periodicity?: ContributionPeriodicity;
    }) =>
      createIndividualContributionAmount({
        db,
        organizationId,
        employmentId,
        code,
        startOn,
        endOn,
        payer,
        amount,
        periodicity,
      });

    const contributionsOfEmployment = async (employmentId: string) => {
      const payslip = await payslipOfEmployment(employmentId);
      return await db
        .select()
        .from(individualContributions)
        .where(eq(individualContributions.payslipId, payslip?.id ?? ""))
        .orderBy(asc(individualContributions.payer));
    };

    test("adds nothing without amounts", async () => {
      const { employmentId } = await hire();

      await draft();

      expect(await contributionsOfEmployment(employmentId)).toEqual([]);
    });

    test("adds the monthly amount as calculated", async () => {
      const { employmentId } = await hire();
      const amountId = await addAmount({ employmentId, amount: 25_000n });

      await draft();

      const contributions = await contributionsOfEmployment(employmentId);
      expect(contributions).toHaveLength(1);
      const [contribution] = contributions;
      expect(contribution?.individualContributionAmountId).toBe(amountId);
      expect(contribution?.payer).toBe(PayslipContributionPayer.EMPLOYEE);
      expect(contribution?.amountMethod).toBe(ContributionAmountMethod.CALCULATED);
      expect(contribution?.amount).toBe(25_000n);
      expect(contribution?.organizationId).toBe(organizationId);
    });

    test("adds the yearly amount divided by 12", async () => {
      const { employmentId } = await hire();
      await addAmount({
        employmentId,
        amount: 300_000n,
        periodicity: ContributionPeriodicity.YEARLY,
      });

      await draft();

      const [contribution] = await contributionsOfEmployment(employmentId);
      expect(contribution?.amount).toBe(25_000n);
    });

    test("adds one contribution per share for an amount paid by employee and employer", async () => {
      const { employmentId } = await hire();
      await addAmount({ employmentId, payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER });

      await draft();

      const contributions = await contributionsOfEmployment(employmentId);
      expect(contributions.map(({ payer }) => payer)).toEqual([
        PayslipContributionPayer.EMPLOYEE,
        PayslipContributionPayer.EMPLOYER,
      ]);
      expect(contributions.map(({ amount }) => amount)).toEqual([25_000n, 25_000n]);
    });

    test("adds the employee and the employer amounts", async () => {
      const { employmentId } = await hire();
      await addAmount({ employmentId, payer: ContributionPayer.EMPLOYEE, amount: 20_000n });
      await addAmount({ employmentId, payer: ContributionPayer.EMPLOYER, amount: 30_000n });

      await draft();

      const contributions = await contributionsOfEmployment(employmentId);
      expect(contributions.map(({ payer, amount }) => ({ payer, amount }))).toEqual([
        { payer: PayslipContributionPayer.EMPLOYEE, amount: 20_000n },
        { payer: PayslipContributionPayer.EMPLOYER, amount: 30_000n },
      ]);
    });

    test("adds one contribution per code", async () => {
      const { employmentId } = await hire();
      await addAmount({ employmentId, code: "BVG1" });
      await addAmount({ employmentId, code: "BVG2" });

      await draft();

      expect(await contributionsOfEmployment(employmentId)).toHaveLength(2);
    });

    test("adds the full monthly amount for an entry during the month", async () => {
      const { employmentId } = await hire({ startOn: new Date("2026-03-15") });
      await addAmount({ employmentId, startOn: new Date("2026-03-15"), amount: 25_000n });

      await draft();

      const [contribution] = await contributionsOfEmployment(employmentId);
      expect(contribution?.amount).toBe(25_000n);
    });

    test("adds the amount valid at the end of the payslip when it changes during the month", async () => {
      const { employmentId } = await hire();
      await addAmount({
        employmentId,
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-03-15"),
        amount: 20_000n,
      });
      const laterId = await addAmount({
        employmentId,
        startOn: new Date("2026-03-16"),
        amount: 30_000n,
      });

      await draft();

      const contributions = await contributionsOfEmployment(employmentId);
      expect(contributions).toHaveLength(1);
      const [contribution] = contributions;
      expect(contribution?.individualContributionAmountId).toBe(laterId);
      expect(contribution?.amount).toBe(30_000n);
    });

    test("skips an amount ended before the payslip", async () => {
      const { employmentId } = await hire();
      await addAmount({
        employmentId,
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-02-28"),
      });

      await draft();

      expect(await contributionsOfEmployment(employmentId)).toEqual([]);
    });

    test("skips an amount starting after the payslip", async () => {
      const { employmentId } = await hire();
      await addAmount({ employmentId, startOn: new Date("2026-04-01") });

      await draft();

      expect(await contributionsOfEmployment(employmentId)).toEqual([]);
    });

    test("only adds the amounts of the employment", async () => {
      const { employmentId } = await hire();
      const { employmentId: otherEmploymentId } = await hire();
      await addAmount({ employmentId: otherEmploymentId });

      await draft();

      expect(await contributionsOfEmployment(employmentId)).toEqual([]);
      expect(await contributionsOfEmployment(otherEmploymentId)).toHaveLength(1);
    });
  });

  describe("statutory contributions", () => {
    const contributionsOfEmployment = async (employmentId: string) => {
      const payslip = await payslipOfEmployment(employmentId);
      return await db
        .select({
          contribution: statutoryContributionRates.contribution,
          rateStartOn: statutoryContributionRates.startOn,
          payer: statutoryContributions.payer,
          base: statutoryContributions.base,
          amount: statutoryContributions.amount,
        })
        .from(statutoryContributions)
        .innerJoin(
          statutoryContributionRates,
          eq(statutoryContributionRates.id, statutoryContributions.statutoryContributionRateId),
        )
        .where(eq(statutoryContributions.payslipId, payslip?.id ?? ""))
        .orderBy(asc(statutoryContributionRates.contribution), asc(statutoryContributions.payer));
    };

    const basesOfEmployment = async (employmentId: string) => [
      ...new Set((await contributionsOfEmployment(employmentId)).map(({ base }) => base)),
    ];

    test("adds nothing without wages", async () => {
      const { employmentId } = await hire();

      await draft();

      expect(await contributionsOfEmployment(employmentId)).toEqual([]);
    });

    test("adds the AHV/IV/EO and the ALV of the employee and the employer on the salary", async () => {
      const { employmentId } = await hire();
      await createWage({ db, organizationId, employmentId, wageTypeId: monthlySalaryId });

      await draft();

      expect(
        (await contributionsOfEmployment(employmentId)).map(
          ({ contribution, payer, base, amount }) => ({ contribution, payer, base, amount }),
        ),
      ).toEqual([
        {
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          payer: PayslipContributionPayer.EMPLOYEE,
          base: 600_000n,
          amount: 31_800n,
        },
        {
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          payer: PayslipContributionPayer.EMPLOYER,
          base: 600_000n,
          amount: 31_800n,
        },
        {
          contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
          payer: PayslipContributionPayer.EMPLOYEE,
          base: 600_000n,
          amount: 6_600n,
        },
        {
          contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
          payer: PayslipContributionPayer.EMPLOYER,
          base: 600_000n,
          amount: 6_600n,
        },
      ]);
    });

    test("leaves the wages not subject to the social security out of the base", async () => {
      const { employmentId } = await hire();
      const childAllowanceId = await wageTypeIdByCode({ db, organizationId, code: "3000" });
      await createWage({ db, organizationId, employmentId, wageTypeId: monthlySalaryId });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: childAllowanceId,
        unitPrice: 21_500n,
      });

      await draft();

      expect(await basesOfEmployment(employmentId)).toEqual([600_000n]);
    });

    test("adds nothing with only wages not subject to the social security", async () => {
      const { employmentId } = await hire();
      const childAllowanceId = await wageTypeIdByCode({ db, organizationId, code: "3000" });
      await createWage({ db, organizationId, employmentId, wageTypeId: childAllowanceId });

      await draft();

      expect(await contributionsOfEmployment(employmentId)).toEqual([]);
    });

    test("takes a deduction subject to the social security away from the base", async () => {
      const { employmentId } = await hire();
      const deductionId = await wageTypeIdByCode({ db, organizationId, code: "2050" });
      await createWage({ db, organizationId, employmentId, wageTypeId: monthlySalaryId });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: deductionId,
        startOn: new Date("2026-03-15"),
        endOn: new Date("2026-03-15"),
        unitPrice: 50_000n,
        recurrence: WageRecurrence.ONE_TIME,
      });

      await draft();

      expect(await basesOfEmployment(employmentId)).toEqual([550_000n]);
    });

    test("adds the salary of the days worked for an entry during the month", async () => {
      const { employmentId } = await hire({ startOn: new Date("2026-03-16") });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2026-03-16"),
      });

      await draft();

      expect(await basesOfEmployment(employmentId)).toEqual([300_000n]);
    });

    test("adds nothing for an employment exempt from the statutory contributions", async () => {
      const { employmentId } = await hire();
      await createWage({ db, organizationId, employmentId, wageTypeId: monthlySalaryId });
      await db
        .update(employments)
        .set({ statutoryContributionsExempt: true })
        .where(eq(employments.id, employmentId));

      await draft();

      expect(await contributionsOfEmployment(employmentId)).toEqual([]);
    });

    test("adds nothing before the 1st of January after the employee turns 17", async () => {
      const { employeeId, employmentId } = await hire();
      await db
        .update(employees)
        .set({ bornOn: new Date("2009-01-01") })
        .where(eq(employees.id, employeeId));
      await createWage({ db, organizationId, employmentId, wageTypeId: monthlySalaryId });

      await draft();

      expect(await contributionsOfEmployment(employmentId)).toEqual([]);
    });

    test("adds no ALV from the month after the employee retires", async () => {
      const { employeeId, employmentId } = await hire();
      await db
        .update(employees)
        .set({ bornOn: new Date("1961-02-28") })
        .where(eq(employees.id, employeeId));
      await createWage({ db, organizationId, employmentId, wageTypeId: monthlySalaryId });

      await draft();

      expect(
        (await contributionsOfEmployment(employmentId)).map(({ contribution, payer }) => ({
          contribution,
          payer,
        })),
      ).toEqual([
        {
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          payer: PayslipContributionPayer.EMPLOYEE,
        },
        {
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          payer: PayslipContributionPayer.EMPLOYER,
        },
      ]);
    });

    const hireRetiree = async () => {
      const { employeeId, employmentId } = await hire();
      await db
        .update(employees)
        .set({ bornOn: new Date("1961-02-28") })
        .where(eq(employees.id, employeeId));
      await createWage({ db, organizationId, employmentId, wageTypeId: monthlySalaryId });
      return employmentId;
    };

    test("takes 1/12 of the retiree exemption away from the AHV/IV/EO base", async () => {
      const employmentId = await hireRetiree();

      await draft();

      expect(
        (await contributionsOfEmployment(employmentId)).map(({ base, amount }) => ({
          base,
          amount,
        })),
      ).toEqual([
        { base: 460_000n, amount: 24_380n },
        { base: 460_000n, amount: 24_380n },
      ]);
    });

    test("converts the retiree exemption to the currency of the payslip", async () => {
      const { employeeId, employmentId } = await hire();
      await db
        .update(employees)
        .set({ bornOn: new Date("1961-02-28") })
        .where(eq(employees.id, employeeId));
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 600_000n,
        currency: "EUR",
      });

      await draft({ exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }] });

      expect(await basesOfEmployment(employmentId)).toEqual([449_463n]);
    });

    test("converts the yearly maximum salary of the ALV to the currency of the payslip", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 5_000_000n,
        currency: "EUR",
      });

      await draft({ exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }] });

      const contributions = await contributionsOfEmployment(employmentId);
      const basesOf = (type: StatutoryContribution) =>
        contributions.filter(({ contribution }) => contribution === type).map(({ base }) => base);

      expect(basesOf(StatutoryContribution.SOCIAL_SECURITY)).toEqual([5_000_000n, 5_000_000n]);
      expect(basesOf(StatutoryContribution.UNEMPLOYMENT_INSURANCE)).toEqual([
        3_983_871n,
        3_983_871n,
      ]);
    });

    test("converts the small salary limit to the currency of the payslip", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 260_000n,
        currency: "EUR",
      });

      await draft({ exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }] });

      expect(await contributionsOfEmployment(employmentId)).toEqual([]);
    });

    describe("in an organization whose base currency is not CHF", () => {
      const chf = { currency: "CHF", exchangeRate: 1.07 };

      const hireWithSalary = async ({
        unitPrice,
        currency = "EUR",
      }: {
        unitPrice: bigint;
        currency?: string;
      }) => {
        const { employeeId, employmentId } = await hire();
        await createWage({
          db,
          organizationId,
          employmentId,
          wageTypeId: monthlySalaryId,
          unitPrice,
          currency,
        });
        return { employeeId, employmentId };
      };

      const unemploymentInsuranceBases = async (employmentId: string) =>
        (await contributionsOfEmployment(employmentId))
          .filter(
            ({ contribution }) => contribution === StatutoryContribution.UNEMPLOYMENT_INSURANCE,
          )
          .map(({ base }) => base);

      beforeEach(async () => {
        await setBaseCurrency("EUR");
      });

      test("converts the yearly maximum salary of the ALV from CHF to the base currency", async () => {
        const { employmentId } = await hireWithSalary({ unitPrice: 5_000_000n });

        await draft({ exchangeRates: [chf] });

        expect(await unemploymentInsuranceBases(employmentId)).toEqual([3_964_350n, 3_964_350n]);
      });

      test("keeps the yearly maximum salary of the ALV for a payslip in CHF", async () => {
        const { employmentId } = await hireWithSalary({ unitPrice: 5_000_000n, currency: "CHF" });

        await draft({ exchangeRates: [chf] });

        expect(await unemploymentInsuranceBases(employmentId)).toEqual([3_705_000n, 3_705_000n]);
      });

      test("converts the yearly maximum salary of the ALV from CHF to another currency", async () => {
        const { employmentId } = await hireWithSalary({ unitPrice: 5_000_000n, currency: "USD" });

        await draft({ exchangeRates: [chf, { currency: "USD", exchangeRate: 0.9 }] });

        expect(await unemploymentInsuranceBases(employmentId)).toEqual([4_404_833n, 4_404_833n]);
      });

      test("converts the retiree exemption from CHF", async () => {
        const { employeeId, employmentId } = await hireWithSalary({ unitPrice: 600_000n });
        await db
          .update(employees)
          .set({ bornOn: new Date("1961-02-28") })
          .where(eq(employees.id, employeeId));

        await draft({ exchangeRates: [chf] });

        expect(await basesOfEmployment(employmentId)).toEqual([450_200n]);
      });

      test("converts the small salary limit from CHF", async () => {
        const { employmentId } = await hireWithSalary({ unitPrice: 260_000n });

        await draft({ exchangeRates: [chf] });

        expect(await payslipOfEmployment(employmentId)).toBeDefined();
        expect(await contributionsOfEmployment(employmentId)).toEqual([]);
      });

      test("fails without a rate for CHF", async () => {
        await hireWithSalary({ unitPrice: 600_000n });

        const result = await draft();

        expect(result.status).toBe("error");
        expect(await payslipsOfBatch()).toEqual([]);
      });
    });

    test("keeps the whole AHV/IV/EO base when the employee waives the retiree exemption", async () => {
      const employmentId = await hireRetiree();
      await db.insert(exemptionWaivers).values({
        organizationId,
        employmentId,
        type: ExemptionWaiverType.RETIREE,
        startYear: 2026,
      });

      await draft();

      expect(await basesOfEmployment(employmentId)).toEqual([600_000n]);
    });

    test("carries the retiree exemption left unused by an earlier issued payslip of the year", async () => {
      const { employeeId, employmentId } = await hire();
      await db
        .update(employees)
        .set({ bornOn: new Date("1961-01-10") })
        .where(eq(employees.id, employeeId));
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        endOn: new Date("2026-02-28"),
        unitPrice: 100_000n,
      });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2026-03-01"),
      });
      const februaryBatchId = await createBatch({
        db,
        organizationId,
        startOn: new Date("2026-02-01"),
        endOn: new Date("2026-02-28"),
      });
      await draft({ id: februaryBatchId });
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.batchId, februaryBatchId));

      await draft();

      const [marchPayslip] = await payslipsOfBatch();
      const bases = await db
        .select({ base: statutoryContributions.base })
        .from(statutoryContributions)
        .where(eq(statutoryContributions.payslipId, marchPayslip?.id ?? ""));
      expect([...new Set(bases.map(({ base }) => base))]).toEqual([420_000n]);
    });

    test("charges nothing on a salary of the year under the small salary limit", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 100_000n,
      });

      await draft();

      expect(await contributionsOfEmployment(employmentId)).toEqual([]);
    });

    test("charges a salary under the small salary limit with a small salary waiver", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 100_000n,
      });
      await db.insert(exemptionWaivers).values({
        organizationId,
        employmentId,
        type: ExemptionWaiverType.SMALL_SALARY,
        startYear: 2026,
      });

      await draft();

      expect(await basesOfEmployment(employmentId)).toEqual([100_000n]);
    });

    test("catches up the year in the month the salary goes above the small salary limit", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        endOn: new Date("2026-02-28"),
        unitPrice: 200_000n,
      });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2026-03-01"),
        unitPrice: 100_000n,
      });
      const februaryBatchId = await createBatch({
        db,
        organizationId,
        startOn: new Date("2026-02-01"),
        endOn: new Date("2026-02-28"),
      });
      await draft({ id: februaryBatchId });
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.batchId, februaryBatchId));

      await draft();

      const [marchPayslip] = await payslipsOfBatch();
      const bases = await db
        .select({ base: statutoryContributions.base })
        .from(statutoryContributions)
        .where(eq(statutoryContributions.payslipId, marchPayslip?.id ?? ""));
      expect([...new Set(bases.map(({ base }) => base))]).toEqual([300_000n]);
    });

    test("caps the ALV base at the maximum salary of the month", async () => {
      const { employmentId } = await hire({ startOn: new Date("2026-03-01") });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 2_000_000n,
      });

      await draft();

      expect(
        (await contributionsOfEmployment(employmentId)).map(({ contribution, payer, base }) => ({
          contribution,
          payer,
          base,
        })),
      ).toEqual([
        {
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          payer: PayslipContributionPayer.EMPLOYEE,
          base: 2_000_000n,
        },
        {
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          payer: PayslipContributionPayer.EMPLOYER,
          base: 2_000_000n,
        },
        {
          contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
          payer: PayslipContributionPayer.EMPLOYEE,
          base: 1_235_000n,
        },
        {
          contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
          payer: PayslipContributionPayer.EMPLOYER,
          base: 1_235_000n,
        },
      ]);
    });

    test("catches up the ALV base capped in an earlier month", async () => {
      const { employmentId } = await hire({ startOn: new Date("2026-02-01") });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        endOn: new Date("2026-02-28"),
        unitPrice: 2_000_000n,
      });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2026-03-01"),
        unitPrice: 500_000n,
      });
      const februaryBatchId = await createBatch({
        db,
        organizationId,
        startOn: new Date("2026-02-01"),
        endOn: new Date("2026-02-28"),
      });
      await draft({ id: februaryBatchId });
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.batchId, februaryBatchId));

      await draft();

      const [marchPayslip] = await payslipsOfBatch();
      expect(
        await db
          .selectDistinct({
            contribution: statutoryContributionRates.contribution,
            base: statutoryContributions.base,
          })
          .from(statutoryContributions)
          .innerJoin(
            statutoryContributionRates,
            eq(statutoryContributionRates.id, statutoryContributions.statutoryContributionRateId),
          )
          .where(eq(statutoryContributions.payslipId, marchPayslip?.id ?? ""))
          .orderBy(asc(statutoryContributionRates.contribution)),
      ).toEqual([
        { contribution: StatutoryContribution.SOCIAL_SECURITY, base: 500_000n },
        { contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE, base: 1_235_000n },
      ]);
    });

    test("uses the rates valid at the end of the payslip", async () => {
      const decemberBatchId = await createBatch({
        db,
        organizationId,
        startOn: new Date("2024-12-01"),
        endOn: new Date("2024-12-31"),
      });
      const { employmentId } = await hire({ startOn: new Date("2024-01-01") });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2024-01-01"),
      });

      await draft({ id: decemberBatchId });

      expect(
        (await contributionsOfEmployment(employmentId)).map(({ contribution, rateStartOn }) => ({
          contribution,
          rateStartOn,
        })),
      ).toEqual([
        {
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          rateStartOn: new Date("2021-01-01"),
        },
        {
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          rateStartOn: new Date("2021-01-01"),
        },
        {
          contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
          rateStartOn: new Date("2016-01-01"),
        },
        {
          contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
          rateStartOn: new Date("2016-01-01"),
        },
      ]);
    });

    test("only adds the contributions of the employment", async () => {
      const first = await hire();
      const second = await hire();
      await createWage({
        db,
        organizationId,
        employmentId: first.employmentId,
        wageTypeId: monthlySalaryId,
      });
      await createWage({
        db,
        organizationId,
        employmentId: second.employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 700_000n,
      });

      await draft();

      expect(await basesOfEmployment(first.employmentId)).toEqual([600_000n]);
      expect(await basesOfEmployment(second.employmentId)).toEqual([700_000n]);
    });
  });

  describe("run again", () => {
    test("creates no second payslip for an employment that has one", async () => {
      await hire();
      await hire();

      await draft();
      await draft();

      expect(await payslipsOfBatch()).toHaveLength(2);
    });

    test("only drafts the employments added since", async () => {
      await hire();
      await draft();

      const { employmentId } = await hire();
      await draft();

      expect(await payslipsOfBatch()).toHaveLength(2);
      expect((await payslipOfEmployment(employmentId))?.batchId).toBe(batchId);
    });

    test("skips the employments already paid in another batch of the month", async () => {
      await hire();
      await draft();

      const otherBatchId = await createBatch({ db, organizationId });
      const { employmentId } = await hire();

      await draft({ id: otherBatchId });

      expect(await payslipsOfBatch(otherBatchId)).toHaveLength(1);
      expect((await payslipOfEmployment(employmentId))?.batchId).toBe(otherBatchId);
    });
  });

  describe("access", () => {
    test("fails for a user outside the organization", async () => {
      await hire();

      const result = await draft({ userId: TEST_OTHER_USER_ID });

      expect(result.status).toBe("error");
      expect(await payslipsOfBatch()).toHaveLength(0);
    });
  });

  describe("statutory admin costs", () => {
    const adminCostsOfEmployment = async (employmentId: string) => {
      const payslip = await payslipOfEmployment(employmentId);
      return await db
        .select({
          payer: statutoryAdminCosts.payer,
          base: statutoryAdminCosts.base,
          amount: statutoryAdminCosts.amount,
        })
        .from(statutoryAdminCosts)
        .where(eq(statutoryAdminCosts.payslipId, payslip?.id ?? ""));
    };

    const addAdminCostRate = () =>
      db.insert(statutoryAdminCostRates).values({
        organizationId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
      });

    test("adds the admin costs of the AHV/IV/EO for the employer", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 600_000n,
      });
      await addAdminCostRate();

      await draft();

      expect(await adminCostsOfEmployment(employmentId)).toEqual([
        { payer: PayslipContributionPayer.EMPLOYER, base: 63_600n, amount: 1_620n },
      ]);
    });

    test("adds no admin costs without an admin cost rate", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 600_000n,
      });

      await draft();

      expect(await adminCostsOfEmployment(employmentId)).toEqual([]);
    });

    test("adds no admin costs on a salary of the year under the small salary limit", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 100_000n,
      });
      await addAdminCostRate();

      await draft();

      expect(await adminCostsOfEmployment(employmentId)).toEqual([]);
    });
  });

  describe("organization contributions", () => {
    const organizationContributionsOfEmployment = async (employmentId: string) => {
      const payslip = await payslipOfEmployment(employmentId);
      return await db
        .select({
          payer: organizationContributions.payer,
          base: organizationContributions.base,
          amount: organizationContributions.amount,
        })
        .from(organizationContributions)
        .where(eq(organizationContributions.payslipId, payslip?.id ?? ""))
        .orderBy(asc(organizationContributions.payer));
    };

    test("adds the FAK of the employer on the salary", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 600_000n,
      });
      await db.insert(employmentContributions).values({
        organizationId,
        employmentId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      });
      await db.insert(organizationContributionRates).values({
        organizationId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 1.2,
      });

      await draft();

      expect(await organizationContributionsOfEmployment(employmentId)).toEqual([
        { payer: PayslipContributionPayer.EMPLOYER, base: 600_000n, amount: 7_200n },
      ]);
    });

    test("charges the salary above the yearly minimum of the rate over the year", async () => {
      const { employmentId } = await hire({ startOn: new Date("2026-02-01") });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        endOn: new Date("2026-02-28"),
        unitPrice: 500_000n,
      });
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2026-03-01"),
        unitPrice: 1_500_000n,
      });
      await db.insert(employmentContributions).values({
        organizationId,
        employmentId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A2",
      });
      await db.insert(organizationContributionRates).values({
        organizationId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A2",
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 1,
        annualMinSalary: 9_900_000n,
        annualMaxSalary: 30_000_000n,
      });
      const februaryBatchId = await createBatch({
        db,
        organizationId,
        startOn: new Date("2026-02-01"),
        endOn: new Date("2026-02-28"),
      });
      await draft({ id: februaryBatchId });
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.batchId, februaryBatchId));

      await draft();

      const [marchPayslip] = await payslipsOfBatch();
      expect(
        await db
          .select({
            base: organizationContributions.base,
            amount: organizationContributions.amount,
          })
          .from(organizationContributions)
          .where(eq(organizationContributions.payslipId, marchPayslip?.id ?? "")),
      ).toEqual([{ base: 350_000n, amount: 3_500n }]);
    });

    test("converts the yearly minimum and maximum of the rate to the currency of the payslip", async () => {
      const hireInsured = async (unitPrice: bigint) => {
        const { employmentId } = await hire();
        await createWage({
          db,
          organizationId,
          employmentId,
          wageTypeId: monthlySalaryId,
          unitPrice,
          currency: "EUR",
        });
        await db.insert(employmentContributions).values({
          organizationId,
          employmentId,
          contribution: OrganizationContribution.SICKNESS_INSURANCE,
          code: "A2",
        });
        return employmentId;
      };
      await db.insert(organizationContributionRates).values({
        organizationId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A2",
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 1,
        annualMinSalary: 9_900_000n,
        annualMaxSalary: 30_000_000n,
      });
      const overMinimum = await hireInsured(3_000_000n);
      const overMaximum = await hireInsured(9_000_000n);

      await draft({ exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }] });

      expect(await organizationContributionsOfEmployment(overMinimum)).toEqual([
        expect.objectContaining({ base: 338_710n }),
      ]);
      expect(await organizationContributionsOfEmployment(overMaximum)).toEqual([
        expect.objectContaining({ base: 5_403_226n }),
      ]);
    });

    test("adds the FAK on the AHV/IV/EO base after the retiree exemption", async () => {
      const { employeeId, employmentId } = await hire();
      await db
        .update(employees)
        .set({ bornOn: new Date("1961-02-28") })
        .where(eq(employees.id, employeeId));
      await createWage({ db, organizationId, employmentId, wageTypeId: monthlySalaryId });
      await db.insert(employmentContributions).values({
        organizationId,
        employmentId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      });
      await db.insert(organizationContributionRates).values({
        organizationId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 1.2,
      });

      await draft();

      expect(await organizationContributionsOfEmployment(employmentId)).toEqual([
        { payer: PayslipContributionPayer.EMPLOYER, base: 460_000n, amount: 5_520n },
      ]);
    });

    test("adds no FAK on a salary of the year under the small salary limit", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 100_000n,
      });
      await db.insert(employmentContributions).values({
        organizationId,
        employmentId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      });
      await db.insert(organizationContributionRates).values({
        organizationId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 1.2,
      });

      await draft();

      expect(await organizationContributionsOfEmployment(employmentId)).toEqual([]);
    });

    test("adds no organization contribution to an employment not insured", async () => {
      const { employmentId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 600_000n,
      });
      await db.insert(organizationContributionRates).values({
        organizationId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYER,
        rate: 1.2,
      });

      await draft();

      expect(await organizationContributionsOfEmployment(employmentId)).toEqual([]);
    });
  });
});
