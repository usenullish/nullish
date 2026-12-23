import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import type { Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  ContributionPayer,
  DbSchema,
  ExemptionWaiverType,
  LegalSex,
  OrganizationContribution,
  PayslipContributionPayer,
  StatutoryContribution,
  WageRecurrence,
} from "@usenullish/nullish-schema/db";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import {
  changePosition,
  createBatch,
  createEmployee,
  createEmployeeBankRelation,
  createEmployment,
  createIndividualContributionAmount,
  createOrganization,
  createPayslip,
  createWage,
  resetDb,
  seedUser,
  wageTypeIdByCode,
  TEST_USER_ID,
} from "../../../../_test-utils";
import {
  listBatchWages,
  listEmploymentsToDraft,
  listOrganizationContributions,
  listPayslipIndividualContributionAmounts,
  listStatutoryAdminCosts,
  listStatutoryContributions,
  listPayslipWages,
  listPayslipYearlyWages,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/drafts";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const employments = DbSchema.Payroll.Employments.EmploymentsSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const exemptionWaivers = DbSchema.Payroll.ExemptionWaivers.ExemptionWaiversSchema;
const statutoryContributionRates =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const statutoryContributions = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryAdminCostRates =
  DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;
const organizationContributionRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

describe("drafts helpers", () => {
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
    employeeId,
    startOn = new Date("2025-01-01"),
    endOn = null,
  }: { employeeId?: string; startOn?: Date; endOn?: Nullable<Date> } = {}) => {
    const id = employeeId ?? (await createEmployee({ db, organizationId }));
    const { employmentId, positionId } = await createEmployment({
      db,
      organizationId,
      employeeId: id,
      startOn,
      endOn,
    });
    return { employeeId: id, employmentId, positionId };
  };

  describe("listEmploymentsToDraft", () => {
    const list = ({ id = organizationId }: { id?: string } = {}) =>
      db.transaction((tx) => listEmploymentsToDraft({ tx, organizationId: id, batch: march }));

    const listedEmploymentIds = async () =>
      (await list()).map(({ employment }) => employment.id).toSorted();

    describe("employments", () => {
      test("returns nothing without employments", async () => {
        expect(await list()).toEqual([]);
      });

      test("returns the employment with its position and no bank account", async () => {
        const { employeeId, employmentId, positionId } = await hire();

        const [draft, ...rest] = await list();

        expect(rest).toHaveLength(0);
        expect(draft?.positionId).toBe(positionId);
        expect(draft?.bankRelationId).toBeNull();
        expect(draft?.employment).toMatchObject({
          id: employmentId,
          organizationId,
          employeeId,
          startOn: new Date("2025-01-01"),
          endOn: null,
        });
      });

      test("returns every employment of the month once", async () => {
        const first = await hire();
        const second = await hire();
        const third = await hire();

        expect(await listedEmploymentIds()).toEqual(
          [first.employmentId, second.employmentId, third.employmentId].toSorted(),
        );
      });

      test("returns an employment ending on the first day of the month", async () => {
        const { employmentId } = await hire({ endOn: new Date("2026-03-01") });

        expect(await listedEmploymentIds()).toEqual([employmentId]);
      });

      test("returns an employment starting on the last day of the month", async () => {
        const { employmentId } = await hire({ startOn: new Date("2026-03-31") });

        expect(await listedEmploymentIds()).toEqual([employmentId]);
      });

      test("returns an employment within the month", async () => {
        const { employmentId } = await hire({
          startOn: new Date("2026-03-05"),
          endOn: new Date("2026-03-20"),
        });

        expect(await listedEmploymentIds()).toEqual([employmentId]);
      });

      test("returns an employment ending after the month", async () => {
        const { employmentId } = await hire({ endOn: new Date("2026-12-31") });

        expect(await listedEmploymentIds()).toEqual([employmentId]);
      });

      test("skips an employment ending on the day before the month", async () => {
        await hire({ endOn: new Date("2026-02-28") });

        expect(await list()).toEqual([]);
      });

      test("skips an employment starting on the day after the month", async () => {
        await hire({ startOn: new Date("2026-04-01") });

        expect(await list()).toEqual([]);
      });

      test("returns both employments of an employee leaving and coming back in the month", async () => {
        const first = await hire({ endOn: new Date("2026-03-10") });
        const second = await hire({
          employeeId: first.employeeId,
          startOn: new Date("2026-03-20"),
        });

        expect(await listedEmploymentIds()).toEqual(
          [first.employmentId, second.employmentId].toSorted(),
        );
      });

      test("skips the employments of another organization", async () => {
        const otherOrganizationId = await createOrganization({ db, withAddress: false });
        await createEmployment({
          db,
          organizationId: otherOrganizationId,
          employeeId: await createEmployee({ db, organizationId: otherOrganizationId }),
        });
        const { employmentId } = await hire();

        expect(await listedEmploymentIds()).toEqual([employmentId]);
      });

      test("returns the employments of the given organization only", async () => {
        await hire();
        const otherOrganizationId = await createOrganization({ db, withAddress: false });
        const { employmentId } = await createEmployment({
          db,
          organizationId: otherOrganizationId,
          employeeId: await createEmployee({ db, organizationId: otherOrganizationId }),
        });

        const listed = await list({ id: otherOrganizationId });

        expect(listed.map(({ employment }) => employment.id)).toEqual([employmentId]);
      });
    });

    describe("position", () => {
      test("returns the position starting latest in the month", async () => {
        const { employmentId, positionId } = await hire();
        const newPositionId = await changePosition({
          db,
          organizationId,
          employmentId,
          positionId,
          startOn: new Date("2026-03-20"),
        });

        const [draft, ...rest] = await list();

        expect(rest).toHaveLength(0);
        expect(draft?.positionId).toBe(newPositionId);
      });

      test("returns the position changed on the first day of the month", async () => {
        const { employmentId, positionId } = await hire();
        const newPositionId = await changePosition({
          db,
          organizationId,
          employmentId,
          positionId,
          startOn: new Date("2026-03-01"),
        });

        const [draft] = await list();

        expect(draft?.positionId).toBe(newPositionId);
      });

      test("returns the position changed on the last day of the month", async () => {
        const { employmentId, positionId } = await hire();
        const newPositionId = await changePosition({
          db,
          organizationId,
          employmentId,
          positionId,
          startOn: new Date("2026-03-31"),
        });

        const [draft] = await list();

        expect(draft?.positionId).toBe(newPositionId);
      });

      test("returns the position of the month when the next one starts after it", async () => {
        const { employmentId, positionId } = await hire();
        await changePosition({
          db,
          organizationId,
          employmentId,
          positionId,
          startOn: new Date("2026-04-01"),
        });

        const [draft] = await list();

        expect(draft?.positionId).toBe(positionId);
      });

      test("returns the position of the month when the previous one ended before it", async () => {
        const { employmentId, positionId } = await hire();
        const newPositionId = await changePosition({
          db,
          organizationId,
          employmentId,
          positionId,
          startOn: new Date("2026-02-15"),
        });

        const [draft] = await list();

        expect(draft?.positionId).toBe(newPositionId);
      });

      test("returns the latest of three positions in the month", async () => {
        const { employmentId, positionId } = await hire();
        const secondPositionId = await changePosition({
          db,
          organizationId,
          employmentId,
          positionId,
          startOn: new Date("2026-03-10"),
        });
        const thirdPositionId = await changePosition({
          db,
          organizationId,
          employmentId,
          positionId: secondPositionId,
          startOn: new Date("2026-03-20"),
        });

        const [draft, ...rest] = await list();

        expect(rest).toHaveLength(0);
        expect(draft?.positionId).toBe(thirdPositionId);
      });

      test("returns the position of each employment", async () => {
        const first = await hire();
        const second = await hire();

        const listed = await list();

        expect(
          listed
            .map(({ employment, positionId }) => ({ employmentId: employment.id, positionId }))
            .toSorted((a, b) => a.employmentId.localeCompare(b.employmentId)),
        ).toEqual(
          [
            { employmentId: first.employmentId, positionId: first.positionId },
            { employmentId: second.employmentId, positionId: second.positionId },
          ].toSorted((a, b) => a.employmentId.localeCompare(b.employmentId)),
        );
      });
    });

    describe("bank account", () => {
      test("returns the active account of the employee", async () => {
        const { employeeId } = await hire();
        const bankRelationId = await createEmployeeBankRelation({ db, organizationId, employeeId });

        const [draft] = await list();

        expect(draft?.bankRelationId).toBe(bankRelationId);
      });

      test("returns no account when the only one is disabled", async () => {
        const { employeeId } = await hire();
        await createEmployeeBankRelation({
          db,
          organizationId,
          employeeId,
          disabledAt: new Date("2026-01-01"),
        });

        const [draft] = await list();

        expect(draft?.bankRelationId).toBeNull();
      });

      test("returns the active account next to disabled ones, once", async () => {
        const { employeeId } = await hire();
        await createEmployeeBankRelation({
          db,
          organizationId,
          employeeId,
          disabledAt: new Date("2025-01-01"),
        });
        await createEmployeeBankRelation({
          db,
          organizationId,
          employeeId,
          disabledAt: new Date("2026-01-01"),
        });
        const bankRelationId = await createEmployeeBankRelation({ db, organizationId, employeeId });

        const [draft, ...rest] = await list();

        expect(rest).toHaveLength(0);
        expect(draft?.bankRelationId).toBe(bankRelationId);
      });

      test("returns the account of each employee", async () => {
        const first = await hire();
        const second = await hire();
        const firstBankRelationId = await createEmployeeBankRelation({
          db,
          organizationId,
          employeeId: first.employeeId,
        });
        const secondBankRelationId = await createEmployeeBankRelation({
          db,
          organizationId,
          employeeId: second.employeeId,
        });

        const listed = await list();

        expect(
          Object.fromEntries(
            listed.map(({ employment, bankRelationId }) => [employment.id, bankRelationId]),
          ),
        ).toEqual({
          [first.employmentId]: firstBankRelationId,
          [second.employmentId]: secondBankRelationId,
        });
      });

      test("returns the account of the employee for both employments of a comeback", async () => {
        const first = await hire({ endOn: new Date("2026-03-10") });
        await hire({ employeeId: first.employeeId, startOn: new Date("2026-03-20") });
        const bankRelationId = await createEmployeeBankRelation({
          db,
          organizationId,
          employeeId: first.employeeId,
        });

        const listed = await list();

        expect(listed.map(({ bankRelationId: id }) => id)).toEqual([
          bankRelationId,
          bankRelationId,
        ]);
      });

      test("returns the positions with several positions and accounts once per employment", async () => {
        const { employeeId, employmentId, positionId } = await hire();
        const newPositionId = await changePosition({
          db,
          organizationId,
          employmentId,
          positionId,
          startOn: new Date("2026-03-20"),
        });
        await createEmployeeBankRelation({
          db,
          organizationId,
          employeeId,
          disabledAt: new Date("2026-01-01"),
        });
        const bankRelationId = await createEmployeeBankRelation({ db, organizationId, employeeId });

        const listed = await list();

        expect(listed).toHaveLength(1);
        expect(listed[0]?.positionId).toBe(newPositionId);
        expect(listed[0]?.bankRelationId).toBe(bankRelationId);
      });
    });

    describe("payslip dates", () => {
      const datesOfDraft = async () => {
        const [draft] = await list();
        return draft?.payslip;
      };

      test("returns the whole month for an employment without end starting before", async () => {
        await hire();

        expect(await datesOfDraft()).toEqual(march);
      });

      test("starts on the entry during the month", async () => {
        await hire({ startOn: new Date("2026-03-15") });

        expect(await datesOfDraft()).toEqual({
          startOn: new Date("2026-03-15"),
          endOn: new Date("2026-03-31"),
        });
      });

      test("ends on the exit during the month", async () => {
        await hire({ endOn: new Date("2026-03-10") });

        expect(await datesOfDraft()).toEqual({
          startOn: new Date("2026-03-01"),
          endOn: new Date("2026-03-10"),
        });
      });

      test("starts and ends with an employment within the month", async () => {
        await hire({ startOn: new Date("2026-03-10"), endOn: new Date("2026-03-20") });

        expect(await datesOfDraft()).toEqual({
          startOn: new Date("2026-03-10"),
          endOn: new Date("2026-03-20"),
        });
      });

      test("ends with the month for an employment ending after", async () => {
        await hire({ endOn: new Date("2026-06-30") });

        expect(await datesOfDraft()).toEqual(march);
      });

      test("returns a single day for an entry on the last day", async () => {
        await hire({ startOn: new Date("2026-03-31") });

        expect(await datesOfDraft()).toEqual({
          startOn: new Date("2026-03-31"),
          endOn: new Date("2026-03-31"),
        });
      });

      test("returns a single day for an exit on the first day", async () => {
        await hire({ endOn: new Date("2026-03-01") });

        expect(await datesOfDraft()).toEqual({
          startOn: new Date("2026-03-01"),
          endOn: new Date("2026-03-01"),
        });
      });
    });

    describe("payslips", () => {
      const marchBatch = async () => createBatch({ db, organizationId });

      test("skips an employment with a payslip in the month", async () => {
        const { employmentId, positionId } = await hire();
        await createPayslip({
          db,
          organizationId,
          batchId: await marchBatch(),
          employmentId,
          positionId,
        });

        expect(await list()).toEqual([]);
      });

      test("skips an employment with a payslip for part of the month", async () => {
        const { employmentId, positionId } = await hire();
        await createPayslip({
          db,
          organizationId,
          batchId: await marchBatch(),
          employmentId,
          positionId,
          startOn: new Date("2026-03-20"),
          endOn: new Date("2026-03-31"),
        });

        expect(await list()).toEqual([]);
      });

      test("skips an employment with a payslip on the last day of the month only", async () => {
        const { employmentId, positionId } = await hire();
        await createPayslip({
          db,
          organizationId,
          batchId: await marchBatch(),
          employmentId,
          positionId,
          startOn: new Date("2026-03-31"),
          endOn: new Date("2026-03-31"),
        });

        expect(await list()).toEqual([]);
      });

      test("skips an employment with a payslip in another batch of the month", async () => {
        const { employmentId, positionId } = await hire();
        await marchBatch();
        await createPayslip({
          db,
          organizationId,
          batchId: await marchBatch(),
          employmentId,
          positionId,
        });

        expect(await list()).toEqual([]);
      });

      test("returns an employment with a payslip in the previous month only", async () => {
        const { employmentId, positionId } = await hire();
        await createPayslip({
          db,
          organizationId,
          batchId: await createBatch({
            db,
            organizationId,
            startOn: new Date("2026-02-01"),
            endOn: new Date("2026-02-28"),
          }),
          employmentId,
          positionId,
          startOn: new Date("2026-02-01"),
          endOn: new Date("2026-02-28"),
        });

        expect(await listedEmploymentIds()).toEqual([employmentId]);
      });

      test("returns an employment with a payslip in the next month only", async () => {
        const { employmentId, positionId } = await hire();
        await createPayslip({
          db,
          organizationId,
          batchId: await createBatch({
            db,
            organizationId,
            startOn: new Date("2026-04-01"),
            endOn: new Date("2026-04-30"),
          }),
          employmentId,
          positionId,
          startOn: new Date("2026-04-01"),
          endOn: new Date("2026-04-30"),
        });

        expect(await listedEmploymentIds()).toEqual([employmentId]);
      });

      test("returns the other employments of a batch with payslips", async () => {
        const paid = await hire();
        const forgotten = await hire();
        await createPayslip({
          db,
          organizationId,
          batchId: await marchBatch(),
          employmentId: paid.employmentId,
          positionId: paid.positionId,
        });

        expect(await listedEmploymentIds()).toEqual([forgotten.employmentId]);
      });

      test("returns the new employment of an employee paid in the month for the previous one", async () => {
        const first = await hire({ endOn: new Date("2026-03-10") });
        const second = await hire({
          employeeId: first.employeeId,
          startOn: new Date("2026-03-20"),
        });
        await createPayslip({
          db,
          organizationId,
          batchId: await marchBatch(),
          employmentId: first.employmentId,
          positionId: first.positionId,
          startOn: new Date("2026-03-01"),
          endOn: new Date("2026-03-10"),
        });

        expect(await listedEmploymentIds()).toEqual([second.employmentId]);
      });
    });
  });

  describe("listBatchWages", () => {
    const list = ({ employmentIds }: { employmentIds: [string, ...string[]] }) =>
      db.transaction((tx) => listBatchWages({ tx, employmentIds, batch: march }));

    const listedWageIds = async ({ employmentIds }: { employmentIds: [string, ...string[]] }) =>
      (await list({ employmentIds })).map(({ id }) => id).toSorted();

    const addWage = ({
      employmentId,
      startOn = new Date("2025-01-01"),
      endOn = null,
      unitPrice,
      currency,
    }: {
      employmentId: string;
      startOn?: Date;
      endOn?: Nullable<Date>;
      unitPrice?: bigint;
      currency?: string;
    }) =>
      createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn,
        endOn,
        unitPrice,
        currency,
      });

    test("returns nothing without wages", async () => {
      const { employmentId } = await hire();

      expect(await list({ employmentIds: [employmentId] })).toEqual([]);
    });

    test("returns the wage with its values", async () => {
      const { employmentId } = await hire();
      const childAllowanceId = await wageTypeIdByCode({ db, organizationId, code: "3000" });
      const wageId = await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: childAllowanceId,
        startOn: new Date("2025-06-01"),
        quantity: 2,
        unitPrice: 21_500n,
      });

      const [wage, ...rest] = await list({ employmentIds: [employmentId] });

      expect(rest).toHaveLength(0);
      expect(wage).toMatchObject({
        id: wageId,
        organizationId,
        employmentId,
        wageTypeId: childAllowanceId,
        startOn: new Date("2025-06-01"),
        endOn: null,
        quantity: 2,
        unitPrice: 21_500n,
        currency: "CHF",
      });
    });

    test("returns a wage without end", async () => {
      const { employmentId } = await hire();
      const wageId = await addWage({ employmentId });

      expect(await listedWageIds({ employmentIds: [employmentId] })).toEqual([wageId]);
    });

    test("returns a wage ending on the first day of the month", async () => {
      const { employmentId } = await hire();
      const wageId = await addWage({ employmentId, endOn: new Date("2026-03-01") });

      expect(await listedWageIds({ employmentIds: [employmentId] })).toEqual([wageId]);
    });

    test("returns a wage starting on the last day of the month", async () => {
      const { employmentId } = await hire();
      const wageId = await addWage({ employmentId, startOn: new Date("2026-03-31") });

      expect(await listedWageIds({ employmentIds: [employmentId] })).toEqual([wageId]);
    });

    test("returns a wage within the month", async () => {
      const { employmentId } = await hire();
      const wageId = await addWage({
        employmentId,
        startOn: new Date("2026-03-05"),
        endOn: new Date("2026-03-20"),
      });

      expect(await listedWageIds({ employmentIds: [employmentId] })).toEqual([wageId]);
    });

    test("skips a wage ending on the day before the month", async () => {
      const { employmentId } = await hire();
      await addWage({ employmentId, endOn: new Date("2026-02-28") });

      expect(await list({ employmentIds: [employmentId] })).toEqual([]);
    });

    test("skips a wage starting on the day after the month", async () => {
      const { employmentId } = await hire();
      await addWage({ employmentId, startOn: new Date("2026-04-01") });

      expect(await list({ employmentIds: [employmentId] })).toEqual([]);
    });

    test("returns both wages of a raise during the month", async () => {
      const { employmentId } = await hire();
      const before = await addWage({ employmentId, endOn: new Date("2026-03-19") });
      const after = await addWage({
        employmentId,
        startOn: new Date("2026-03-20"),
        unitPrice: 660_000n,
      });

      expect(await listedWageIds({ employmentIds: [employmentId] })).toEqual(
        [before, after].toSorted(),
      );
    });

    test("returns only the wage of the month next to the previous and next ones", async () => {
      const { employmentId } = await hire();
      await addWage({ employmentId, endOn: new Date("2026-02-28") });
      const current = await addWage({
        employmentId,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
      });
      await addWage({ employmentId, startOn: new Date("2026-04-01") });

      expect(await listedWageIds({ employmentIds: [employmentId] })).toEqual([current]);
    });

    test("returns the wages of every given employment", async () => {
      const first = await hire();
      const second = await hire();
      const firstWageId = await addWage({ employmentId: first.employmentId });
      const secondWageId = await addWage({ employmentId: second.employmentId });

      expect(
        await listedWageIds({ employmentIds: [first.employmentId, second.employmentId] }),
      ).toEqual([firstWageId, secondWageId].toSorted());
    });

    test("skips the wages of the employments not given", async () => {
      const first = await hire();
      const second = await hire();
      const firstWageId = await addWage({ employmentId: first.employmentId });
      await addWage({ employmentId: second.employmentId });

      expect(await listedWageIds({ employmentIds: [first.employmentId] })).toEqual([firstWageId]);
    });

    test("returns a wage in a foreign currency", async () => {
      const { employmentId } = await hire();
      await addWage({ employmentId, currency: "EUR" });

      const [wage] = await list({ employmentIds: [employmentId] });

      expect(wage?.currency).toBe("EUR");
    });

    test("returns a wage outside the employment", async () => {
      const { employmentId } = await hire({ startOn: new Date("2026-03-15") });
      const wageId = await addWage({
        employmentId,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-10"),
      });

      expect(await listedWageIds({ employmentIds: [employmentId] })).toEqual([wageId]);
    });
  });

  describe("listPayslipWages", () => {
    const list = ({ payslipIds }: { payslipIds: [string, ...string[]] }) =>
      db.transaction((tx) => listPayslipWages({ tx, payslipIds }));

    type WageValues = {
      startOn?: Date;
      endOn?: Nullable<Date>;
      unitPrice?: bigint;
      yearly?: boolean;
    };

    const draftPayslip = async ({
      wages = [],
      startOn = march.startOn,
      endOn = march.endOn,
    }: { wages?: WageValues[]; startOn?: Date; endOn?: Date } = {}) => {
      const { employmentId, positionId } = await hire();
      for (const wage of wages) {
        await createWage({
          db,
          organizationId,
          employmentId,
          wageTypeId:
            wage.yearly === true
              ? await wageTypeIdByCode({ db, organizationId, code: "1200" })
              : monthlySalaryId,
          startOn: wage.startOn ?? new Date("2025-01-01"),
          endOn: wage.endOn ?? null,
          unitPrice: wage.unitPrice,
          recurrence: wage.yearly === true ? WageRecurrence.YEARLY : WageRecurrence.MONTHLY,
        });
      }
      const payslipId = await createPayslip({
        db,
        organizationId,
        batchId: await createBatch({ db, organizationId }),
        employmentId,
        positionId,
        startOn,
        endOn,
      });
      return { employmentId, positionId, payslipId };
    };

    const daysOf = async ({ payslipId }: { payslipId: string }) =>
      (await list({ payslipIds: [payslipId] })).map(({ days }) => days);

    test("returns nothing without wages", async () => {
      const { payslipId } = await draftPayslip();

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("returns the wage with its values and the days of the payslip", async () => {
      const childAllowanceId = await wageTypeIdByCode({ db, organizationId, code: "3000" });
      const { employmentId, positionId } = await hire();
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: childAllowanceId,
        startOn: new Date("2025-06-01"),
        quantity: 2,
        unitPrice: 21_500n,
      });
      const payslipId = await createPayslip({
        db,
        organizationId,
        batchId: await createBatch({ db, organizationId }),
        employmentId,
        positionId,
      });

      expect(await list({ payslipIds: [payslipId] })).toEqual([
        {
          payslipId,
          wage: {
            organizationId,
            wageTypeId: childAllowanceId,
            quantity: 2,
            unitPrice: 21_500n,
            recurrence: WageRecurrence.MONTHLY,
          },
          days: march,
        },
      ]);
    });

    test("returns both wages of a raise during the month with their days", async () => {
      const { payslipId } = await draftPayslip({
        wages: [
          { endOn: new Date("2026-03-19") },
          { startOn: new Date("2026-03-20"), unitPrice: 660_000n },
        ],
      });

      expect(await daysOf({ payslipId })).toEqual([
        { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-19") },
        { startOn: new Date("2026-03-20"), endOn: new Date("2026-03-31") },
      ]);
    });

    test("starts the days on the start of a payslip during the month", async () => {
      const { payslipId } = await draftPayslip({
        wages: [{}],
        startOn: new Date("2026-03-15"),
      });

      expect(await daysOf({ payslipId })).toEqual([
        { startOn: new Date("2026-03-15"), endOn: new Date("2026-03-31") },
      ]);
    });

    test("ends the days on the end of a payslip during the month", async () => {
      const { payslipId } = await draftPayslip({ wages: [{}], endOn: new Date("2026-03-10") });

      expect(await daysOf({ payslipId })).toEqual([
        { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-10") },
      ]);
    });

    test("returns a single day for a wage starting on the last day of the payslip", async () => {
      const { payslipId } = await draftPayslip({ wages: [{ startOn: new Date("2026-03-31") }] });

      expect(await daysOf({ payslipId })).toEqual([
        { startOn: new Date("2026-03-31"), endOn: new Date("2026-03-31") },
      ]);
    });

    test("returns a single day for a wage ending on the first day of the payslip", async () => {
      const { payslipId } = await draftPayslip({ wages: [{ endOn: new Date("2026-03-01") }] });

      expect(await daysOf({ payslipId })).toEqual([
        { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-01") },
      ]);
    });

    test("skips a wage outside the payslip", async () => {
      const { payslipId } = await draftPayslip({
        wages: [{ startOn: new Date("2026-03-01"), endOn: new Date("2026-03-10") }],
        startOn: new Date("2026-03-15"),
      });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("skips a wage ending on the day before the payslip", async () => {
      const { payslipId } = await draftPayslip({ wages: [{ endOn: new Date("2026-02-28") }] });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("skips a wage starting on the day after the payslip", async () => {
      const { payslipId } = await draftPayslip({ wages: [{ startOn: new Date("2026-04-01") }] });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("leaves out the yearly wages", async () => {
      const { payslipId } = await draftPayslip({
        wages: [{ startOn: new Date("2025-03-01"), yearly: true }],
      });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("returns the wages of every given payslip", async () => {
      const first = await draftPayslip({ wages: [{}] });
      const second = await draftPayslip({ wages: [{}] });

      const wages = await list({ payslipIds: [first.payslipId, second.payslipId] });

      expect(wages.map(({ payslipId }) => payslipId).toSorted()).toEqual(
        [first.payslipId, second.payslipId].toSorted(),
      );
    });

    test("skips the wages of the payslips not given", async () => {
      const first = await draftPayslip({ wages: [{}] });
      await draftPayslip({ wages: [{}] });

      const wages = await list({ payslipIds: [first.payslipId] });

      expect(wages.map(({ payslipId }) => payslipId)).toEqual([first.payslipId]);
    });
  });

  describe("listPayslipYearlyWages", () => {
    const list = ({ payslipIds }: { payslipIds: [string, ...string[]] }) =>
      db.transaction((tx) => listPayslipYearlyWages({ tx, payslipIds }));

    const december = { startOn: new Date("2026-12-01"), endOn: new Date("2026-12-31") };

    const draftPayslip = async ({
      employment = {},
      wage = {},
      batch = december,
      payslip = batch,
    }: {
      employment?: { startOn?: Date; endOn?: Nullable<Date> };
      wage?: { startOn?: Date; endOn?: Nullable<Date> };
      batch?: { startOn: Date; endOn: Date };
      payslip?: { startOn: Date; endOn: Date };
    } = {}) => {
      const { employmentId, positionId } = await hire(employment);
      await createWage({
        db,
        organizationId,
        employmentId,
        wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1200" }),
        startOn: wage.startOn ?? new Date("2025-12-01"),
        endOn: wage.endOn ?? null,
        recurrence: WageRecurrence.YEARLY,
      });
      return createPayslip({
        db,
        organizationId,
        batchId: await createBatch({ db, organizationId, ...batch }),
        employmentId,
        positionId,
        ...payslip,
      });
    };

    const daysOf = async (payslipId: string) =>
      (await list({ payslipIds: [payslipId] })).map(({ days }) => days);

    test("returns a yearly wage on the December payslip with its days of the year", async () => {
      const payslipId = await draftPayslip();

      expect(await daysOf(payslipId)).toEqual([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-12-31") },
      ]);
    });

    test("starts the days on the start of an employment during the year", async () => {
      const payslipId = await draftPayslip({
        employment: { startOn: new Date("2026-06-01") },
        wage: { startOn: new Date("2026-06-01") },
      });

      expect(await daysOf(payslipId)).toEqual([
        { startOn: new Date("2026-06-01"), endOn: new Date("2026-12-31") },
      ]);
    });

    test("starts the days on the start of a wage during the year", async () => {
      const payslipId = await draftPayslip({ wage: { startOn: new Date("2026-07-01") } });

      expect(await daysOf(payslipId)).toEqual([
        { startOn: new Date("2026-07-01"), endOn: new Date("2026-12-31") },
      ]);
    });

    test("ends the days on the end of a wage during the year", async () => {
      const payslipId = await draftPayslip({
        wage: { startOn: new Date("2025-12-01"), endOn: new Date("2026-09-30") },
      });

      expect(await daysOf(payslipId)).toEqual([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-09-30") },
      ]);
    });

    test("returns a yearly wage on the last payslip of an employment ending before December", async () => {
      const april = { startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") };
      const payslipId = await draftPayslip({
        employment: { endOn: april.endOn },
        batch: april,
      });

      expect(await daysOf(payslipId)).toEqual([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-04-30") },
      ]);
    });

    test("ends the days on the last day of an employment ending during the month", async () => {
      const april = { startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") };
      const payslipId = await draftPayslip({
        employment: { endOn: new Date("2026-04-15") },
        batch: april,
        payslip: { startOn: april.startOn, endOn: new Date("2026-04-15") },
      });

      expect(await daysOf(payslipId)).toEqual([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-04-15") },
      ]);
    });

    test("skips a yearly wage before December while the employment goes on", async () => {
      const payslipId = await draftPayslip({ batch: march });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("skips a yearly wage ended before the year", async () => {
      const payslipId = await draftPayslip({
        wage: { startOn: new Date("2024-12-01"), endOn: new Date("2025-12-31") },
      });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("skips a yearly wage ended before the start of the employment during the year", async () => {
      const payslipId = await draftPayslip({
        employment: { startOn: new Date("2026-06-01") },
        wage: { startOn: new Date("2025-12-01"), endOn: new Date("2026-03-31") },
      });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("skips a yearly wage starting after the end of the employment", async () => {
      const april = { startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") };
      const payslipId = await draftPayslip({
        employment: { endOn: april.endOn },
        wage: { startOn: new Date("2026-05-01") },
        batch: april,
      });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("skips a yearly wage starting after the payslip", async () => {
      const payslipId = await draftPayslip({ wage: { startOn: new Date("2027-01-01") } });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });
  });

  describe("listPayslipIndividualContributionAmounts", () => {
    const list = ({ payslipIds }: { payslipIds: [string, ...string[]] }) =>
      db.transaction((tx) => listPayslipIndividualContributionAmounts({ tx, payslipIds }));

    const listedAmountIds = async ({ payslipIds }: { payslipIds: [string, ...string[]] }) =>
      (await list({ payslipIds })).map(({ contributionAmount: { id } }) => id).toSorted();

    const draftPayslip = async ({
      startOn = march.startOn,
      endOn = march.endOn,
    }: { startOn?: Date; endOn?: Date } = {}) => {
      const { employmentId, positionId } = await hire();
      const payslipId = await createPayslip({
        db,
        organizationId,
        batchId: await createBatch({ db, organizationId }),
        employmentId,
        positionId,
        startOn,
        endOn,
      });
      return { employmentId, payslipId };
    };

    const addAmount = (args: { employmentId: string; startOn?: Date; endOn?: Nullable<Date> }) =>
      createIndividualContributionAmount({ db, organizationId, ...args });

    test("returns nothing without amounts", async () => {
      const { payslipId } = await draftPayslip();

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("returns the amount with its payslip", async () => {
      const { employmentId, payslipId } = await draftPayslip();
      const amountId = await addAmount({ employmentId });

      const [row, ...rest] = await list({ payslipIds: [payslipId] });

      expect(rest).toHaveLength(0);
      expect(row?.payslipId).toBe(payslipId);
      expect(row?.contributionAmount).toMatchObject({ id: amountId, organizationId, employmentId });
    });

    test("returns both amounts of a change during the month", async () => {
      const { employmentId, payslipId } = await draftPayslip();
      const before = await addAmount({ employmentId, endOn: new Date("2026-03-19") });
      const after = await addAmount({ employmentId, startOn: new Date("2026-03-20") });

      expect(await listedAmountIds({ payslipIds: [payslipId] })).toEqual(
        [before, after].toSorted(),
      );
    });

    test("returns an amount starting on the last day of the payslip", async () => {
      const { employmentId, payslipId } = await draftPayslip();
      const amountId = await addAmount({ employmentId, startOn: new Date("2026-03-31") });

      expect(await listedAmountIds({ payslipIds: [payslipId] })).toEqual([amountId]);
    });

    test("returns an amount ending on the first day of the payslip", async () => {
      const { employmentId, payslipId } = await draftPayslip();
      const amountId = await addAmount({ employmentId, endOn: new Date("2026-03-01") });

      expect(await listedAmountIds({ payslipIds: [payslipId] })).toEqual([amountId]);
    });

    test("skips an amount ending on the day before the payslip", async () => {
      const { employmentId, payslipId } = await draftPayslip();
      await addAmount({ employmentId, endOn: new Date("2026-02-28") });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("skips an amount starting after a payslip ending during the month", async () => {
      const { employmentId, payslipId } = await draftPayslip({ endOn: new Date("2026-03-10") });
      await addAmount({ employmentId, startOn: new Date("2026-03-15") });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("returns the amounts of every given payslip", async () => {
      const first = await draftPayslip();
      const second = await draftPayslip();
      const firstId = await addAmount({ employmentId: first.employmentId });
      const secondId = await addAmount({ employmentId: second.employmentId });

      expect(await listedAmountIds({ payslipIds: [first.payslipId, second.payslipId] })).toEqual(
        [firstId, secondId].toSorted(),
      );
    });

    test("skips the amounts of the payslips not given", async () => {
      const first = await draftPayslip();
      const second = await draftPayslip();
      const firstId = await addAmount({ employmentId: first.employmentId });
      await addAmount({ employmentId: second.employmentId });

      expect(await listedAmountIds({ payslipIds: [first.payslipId] })).toEqual([firstId]);
    });
  });

  describe("listStatutoryContributions", () => {
    const list = ({ payslipIds }: { payslipIds: [string, ...string[]] }) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
        return listStatutoryContributions({ tx, payslipIds });
      });

    const draftPayslip = async ({
      startOn = march.startOn,
      endOn = march.endOn,
      retireeWaiverStartYear,
    }: { startOn?: Date; endOn?: Date; retireeWaiverStartYear?: number } = {}) => {
      const { employeeId, employmentId, positionId } = await hire({
        startOn: new Date("2024-01-01"),
      });
      if (retireeWaiverStartYear !== undefined) {
        await db.insert(exemptionWaivers).values({
          organizationId,
          employmentId,
          type: ExemptionWaiverType.RETIREE,
          startYear: retireeWaiverStartYear,
        });
      }
      const payslipId = await createPayslip({
        db,
        organizationId,
        batchId: await createBatch({ db, organizationId, startOn, endOn }),
        employmentId,
        positionId,
        startOn,
        endOn,
      });
      return { employeeId, employmentId, payslipId };
    };

    const setBornOn = ({ employeeId, bornOn }: { employeeId: string; bornOn: Date }) =>
      db.update(employees).set({ bornOn }).where(eq(employees.id, employeeId));

    const addLine = async ({
      payslipId,
      code = "1000",
      unitPrice = 600_000n,
    }: {
      payslipId: string;
      code?: string;
      unitPrice?: bigint;
    }) =>
      db.insert(payslipLines).values({
        organizationId,
        payslipId,
        wageTypeId: await wageTypeIdByCode({ db, organizationId, code }),
        quantity: 1,
        unitPrice,
      });

    const rateIdsStartingOn = async (startOn: Date) =>
      (
        await db
          .select({ id: statutoryContributionRates.id })
          .from(statutoryContributionRates)
          .where(eq(statutoryContributionRates.startOn, startOn))
      ).map(({ id }) => id);

    const basesOf = async ({ payslipId }: { payslipId: string }) => [
      ...new Set((await list({ payslipIds: [payslipId] })).map(({ base }) => base)),
    ];

    test("returns nothing without lines", async () => {
      const { payslipId } = await draftPayslip();

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("returns the base of the payslip for each rate", async () => {
      const { payslipId } = await draftPayslip();
      await addLine({ payslipId });

      const contributions = await list({ payslipIds: [payslipId] });

      expect(contributions).toHaveLength(2);
      expect(contributions.map(({ rate: { id } }) => id).toSorted()).toEqual(
        (await rateIdsStartingOn(new Date("2025-01-01"))).toSorted(),
      );
      for (const contribution of contributions) {
        expect(contribution).toMatchObject({
          organizationId,
          payslip: { id: payslipId },
          rate: { payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER },
          base: 600_000n,
        });
      }
    });

    test("sums the lines subject to the social security", async () => {
      const { payslipId } = await draftPayslip();
      await addLine({ payslipId });
      await addLine({ payslipId, unitPrice: 100_000n });

      expect(await basesOf({ payslipId })).toEqual([700_000n]);
    });

    test("leaves out the lines not subject to the social security", async () => {
      const { payslipId } = await draftPayslip();
      await addLine({ payslipId });
      await addLine({ payslipId, code: "3000", unitPrice: 21_500n });

      expect(await basesOf({ payslipId })).toEqual([600_000n]);
    });

    test("returns nothing with only lines not subject to the social security", async () => {
      const { payslipId } = await draftPayslip();
      await addLine({ payslipId, code: "3000" });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("takes a deduction away from the base", async () => {
      const { payslipId } = await draftPayslip();
      await addLine({ payslipId });
      await addLine({ payslipId, code: "2050", unitPrice: 50_000n });

      expect(await basesOf({ payslipId })).toEqual([550_000n]);
    });

    test("returns nothing for an employment exempt from the statutory contributions", async () => {
      const { employmentId, positionId } = await hire();
      await db
        .update(employments)
        .set({ statutoryContributionsExempt: true })
        .where(eq(employments.id, employmentId));
      const payslipId = await createPayslip({
        db,
        organizationId,
        batchId: await createBatch({ db, organizationId }),
        employmentId,
        positionId,
      });
      await addLine({ payslipId });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("returns the rates valid at the end of the payslip", async () => {
      const { payslipId } = await draftPayslip({
        startOn: new Date("2024-12-01"),
        endOn: new Date("2024-12-31"),
      });
      await addLine({ payslipId });

      const contributions = await list({ payslipIds: [payslipId] });

      expect(contributions.map(({ rate: { id } }) => id).toSorted()).toEqual(
        [
          ...(await rateIdsStartingOn(new Date("2021-01-01"))),
          ...(await rateIdsStartingOn(new Date("2016-01-01"))),
        ].toSorted(),
      );
    });

    test("returns nothing before the 1st of January after the employee turns 17", async () => {
      const { employeeId, payslipId } = await draftPayslip();
      await setBornOn({ employeeId, bornOn: new Date("2009-01-01") });
      await addLine({ payslipId });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("returns the contributions from the 1st of January after the employee turns 17", async () => {
      const { employeeId, payslipId } = await draftPayslip({
        startOn: new Date("2027-01-01"),
        endOn: new Date("2027-01-31"),
      });
      await setBornOn({ employeeId, bornOn: new Date("2009-12-31") });
      await addLine({ payslipId });

      expect(await basesOf({ payslipId })).toEqual([600_000n]);
    });

    test("returns the contributions of an employee who turned 17 on the last day of last year", async () => {
      const { employeeId, payslipId } = await draftPayslip();
      await setBornOn({ employeeId, bornOn: new Date("2008-12-31") });
      await addLine({ payslipId });

      expect(await basesOf({ payslipId })).toEqual([600_000n]);
    });

    const contributionsOf = async ({ payslipId }: { payslipId: string }) =>
      (
        await db
          .select({ contribution: statutoryContributionRates.contribution })
          .from(statutoryContributionRates)
          .where(
            inArray(
              statutoryContributionRates.id,
              (await list({ payslipIds: [payslipId] })).map(({ rate: { id } }) => id),
            ),
          )
      )
        .map(({ contribution }) => contribution)
        .toSorted();

    test("returns the ALV in the month the employee retires", async () => {
      const { employeeId, payslipId } = await draftPayslip();
      await setBornOn({ employeeId, bornOn: new Date("1961-03-10") });
      await addLine({ payslipId });

      expect(await contributionsOf({ payslipId })).toEqual([
        StatutoryContribution.SOCIAL_SECURITY,
        StatutoryContribution.UNEMPLOYMENT_INSURANCE,
      ]);
    });

    test("leaves out the ALV from the month after the employee retires", async () => {
      const { employeeId, payslipId } = await draftPayslip();
      await setBornOn({ employeeId, bornOn: new Date("1961-02-28") });
      await addLine({ payslipId });

      expect(await contributionsOf({ payslipId })).toEqual([StatutoryContribution.SOCIAL_SECURITY]);
    });

    const retireeExemptionsOf = async ({ payslipId }: { payslipId: string }) =>
      (await list({ payslipIds: [payslipId] })).map(
        ({ base, hasRetireeExemption, rate: { retireeAnnualExemption } }) => ({
          base,
          hasRetireeExemption,
          retireeAnnualExemption,
        }),
      );

    test("returns the salary and the retiree exemption from the month after the employee retires", async () => {
      const { employeeId, payslipId } = await draftPayslip();
      await setBornOn({ employeeId, bornOn: new Date("1961-02-28") });
      await addLine({ payslipId });

      expect(await retireeExemptionsOf({ payslipId })).toEqual([
        { base: 600_000n, hasRetireeExemption: true, retireeAnnualExemption: 1_680_000n },
      ]);
    });

    test("returns no retiree exemption in the month the employee retires", async () => {
      const { employeeId, payslipId } = await draftPayslip();
      await setBornOn({ employeeId, bornOn: new Date("1961-03-10") });
      await addLine({ payslipId });

      expect(
        (await retireeExemptionsOf({ payslipId })).map(
          ({ hasRetireeExemption }) => hasRetireeExemption,
        ),
      ).toEqual([false, false]);
    });

    test("returns no retiree exemption when a retiree waiver covers the year", async () => {
      const { employeeId, payslipId } = await draftPayslip({ retireeWaiverStartYear: 2026 });
      await setBornOn({ employeeId, bornOn: new Date("1961-02-28") });
      await addLine({ payslipId });

      expect(await retireeExemptionsOf({ payslipId })).toEqual([
        { base: 600_000n, hasRetireeExemption: false, retireeAnnualExemption: 1_680_000n },
      ]);
    });

    test("returns the bases of every given payslip", async () => {
      const first = await draftPayslip();
      const second = await draftPayslip();
      await addLine({ payslipId: first.payslipId });
      await addLine({ payslipId: second.payslipId, unitPrice: 700_000n });

      expect(await basesOf({ payslipId: first.payslipId })).toEqual([600_000n]);
      expect(await basesOf({ payslipId: second.payslipId })).toEqual([700_000n]);
    });

    test("skips the payslips not given", async () => {
      const first = await draftPayslip();
      const second = await draftPayslip();
      await addLine({ payslipId: first.payslipId });
      await addLine({ payslipId: second.payslipId });

      const contributions = await list({ payslipIds: [first.payslipId] });

      expect(new Set(contributions.map(({ payslip: { id } }) => id))).toEqual(
        new Set([first.payslipId]),
      );
    });
  });

  describe("listStatutoryAdminCosts", () => {
    const list = ({ payslipIds }: { payslipIds: [string, ...string[]] }) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
        return listStatutoryAdminCosts({ tx, payslipIds });
      });

    const payslipWithSocialSecurity = async () => {
      const { employmentId, positionId } = await hire();
      const payslipId = await createPayslip({
        db,
        organizationId,
        batchId: await createBatch({ db, organizationId, ...march }),
        employmentId,
        positionId,
        ...march,
      });
      const [rate] = await db
        .select({ id: statutoryContributionRates.id })
        .from(statutoryContributionRates)
        .where(
          and(
            eq(statutoryContributionRates.contribution, StatutoryContribution.SOCIAL_SECURITY),
            isNull(statutoryContributionRates.endOn),
          ),
        );
      await db.insert(statutoryContributions).values(
        [PayslipContributionPayer.EMPLOYEE, PayslipContributionPayer.EMPLOYER].map((payer) => ({
          organizationId,
          payslipId,
          statutoryContributionRateId: rate?.id ?? "",
          payer,
          base: 600_000n,
        })),
      );
      return payslipId;
    };

    const addAdminCostRate = async ({ endOn = null }: { endOn?: Nullable<Date> } = {}) => {
      const [rate] = await db
        .insert(statutoryAdminCostRates)
        .values({
          organizationId,
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          startOn: new Date("2026-01-01"),
          endOn,
          payer: ContributionPayer.EMPLOYER,
          rate: 2.55,
        })
        .returning();
      return rate?.id ?? "";
    };

    test("returns the statutory contributions of the employee and the employer as base", async () => {
      const payslipId = await payslipWithSocialSecurity();
      const rateId = await addAdminCostRate();

      expect(await list({ payslipIds: [payslipId] })).toEqual([
        {
          organizationId,
          payslipId,
          rate: { id: rateId, payer: ContributionPayer.EMPLOYER },
          base: 63_600n,
        },
      ]);
    });

    test("returns nothing without an admin cost rate", async () => {
      const payslipId = await payslipWithSocialSecurity();

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("skips an admin cost rate ended before the end of the payslip", async () => {
      const payslipId = await payslipWithSocialSecurity();
      await addAdminCostRate({ endOn: new Date("2026-03-30") });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("leaves the unemployment insurance out of the base", async () => {
      const payslipId = await payslipWithSocialSecurity();
      await addAdminCostRate();
      const [unemploymentRate] = await db
        .select({ id: statutoryContributionRates.id })
        .from(statutoryContributionRates)
        .where(
          and(
            eq(
              statutoryContributionRates.contribution,
              StatutoryContribution.UNEMPLOYMENT_INSURANCE,
            ),
            isNull(statutoryContributionRates.endOn),
          ),
        );
      await db.insert(statutoryContributions).values({
        organizationId,
        payslipId,
        statutoryContributionRateId: unemploymentRate?.id ?? "",
        payer: PayslipContributionPayer.EMPLOYEE,
        base: 600_000n,
      });

      const adminCosts = await list({ payslipIds: [payslipId] });

      expect(adminCosts.map(({ base }) => base)).toEqual([63_600n]);
    });

    test("skips the payslips not given", async () => {
      const first = await payslipWithSocialSecurity();
      await payslipWithSocialSecurity();
      await addAdminCostRate();

      const adminCosts = await list({ payslipIds: [first] });

      expect(adminCosts.map(({ payslipId }) => payslipId)).toEqual([first]);
    });
  });

  describe("listOrganizationContributions", () => {
    const list = ({ payslipIds }: { payslipIds: [string, ...string[]] }) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
        return listOrganizationContributions({ tx, payslipIds });
      });

    const payslipWithLines = async () => {
      const { employeeId, employmentId, positionId } = await hire();
      const payslipId = await createPayslip({
        db,
        organizationId,
        batchId: await createBatch({ db, organizationId, ...march }),
        employmentId,
        positionId,
        ...march,
      });
      await db.insert(payslipLines).values([
        {
          organizationId,
          payslipId,
          wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1000" }),
          quantity: 1,
          unitPrice: 600_000n,
        },
        {
          organizationId,
          payslipId,
          wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "2000" }),
          quantity: 1,
          unitPrice: 100_000n,
        },
      ]);
      return { employeeId, employmentId, payslipId };
    };

    const insure = ({
      employmentId,
      contribution,
      code = null,
    }: {
      employmentId: string;
      contribution: OrganizationContribution;
      code?: Nullable<string>;
    }) =>
      db
        .insert(employmentContributions)
        .values({ organizationId, employmentId, contribution, code });

    const addRate = async ({
      contribution,
      code = null,
      legalSex = null,
      endOn = null,
    }: {
      contribution: OrganizationContribution;
      code?: Nullable<string>;
      legalSex?: Nullable<LegalSex>;
      endOn?: Nullable<Date>;
    }) => {
      const [rate] = await db
        .insert(organizationContributionRates)
        .values({
          organizationId,
          contribution,
          code,
          legalSex,
          startOn: new Date("2026-01-01"),
          endOn,
          payer: ContributionPayer.EMPLOYER,
          rate: 1,
        })
        .returning();
      return rate?.id ?? "";
    };

    test("returns the lines subject to the KTG as base of the sickness insurance", async () => {
      const { employmentId, payslipId } = await payslipWithLines();
      await insure({ employmentId, contribution: OrganizationContribution.SICKNESS_INSURANCE });
      const rateId = await addRate({ contribution: OrganizationContribution.SICKNESS_INSURANCE });

      expect(await list({ payslipIds: [payslipId] })).toEqual([
        {
          organizationId,
          payslip: {
            id: payslipId,
            startOn: march.startOn,
            endOn: march.endOn,
            employmentStartOn: new Date("2025-01-01"),
          },
          rate: {
            id: rateId,
            contribution: OrganizationContribution.SICKNESS_INSURANCE,
            code: null,
            payer: ContributionPayer.EMPLOYER,
            annualMinSalary: null,
            annualMaxSalary: null,
          },
          base: 700_000n,
        },
      ]);
    });

    test("returns the lines subject to the UVG as base of the accident insurance", async () => {
      const { employmentId, payslipId } = await payslipWithLines();
      await insure({
        employmentId,
        contribution: OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
        code: "A1",
      });
      await addRate({
        contribution: OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
        code: "A1",
      });

      expect((await list({ payslipIds: [payslipId] })).map(({ base }) => base)).toEqual([600_000n]);
    });

    test("returns nothing for an employment not insured in the contribution", async () => {
      const { payslipId } = await payslipWithLines();
      await addRate({ contribution: OrganizationContribution.SICKNESS_INSURANCE });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("skips a rate of another code", async () => {
      const { employmentId, payslipId } = await payslipWithLines();
      await insure({
        employmentId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
      });
      await addRate({ contribution: OrganizationContribution.SICKNESS_INSURANCE, code: "B1" });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("returns the rate of the legal sex of the employee", async () => {
      const { employeeId, employmentId, payslipId } = await payslipWithLines();
      await db
        .update(employees)
        .set({ legalSex: LegalSex.FEMALE })
        .where(eq(employees.id, employeeId));
      await insure({
        employmentId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
      });
      await addRate({
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
        legalSex: LegalSex.MALE,
      });
      const rateId = await addRate({
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
        legalSex: LegalSex.FEMALE,
      });

      expect((await list({ payslipIds: [payslipId] })).map(({ rate: { id } }) => id)).toEqual([
        rateId,
      ]);
    });

    test("skips a rate ended before the end of the payslip", async () => {
      const { employmentId, payslipId } = await payslipWithLines();
      await insure({ employmentId, contribution: OrganizationContribution.SICKNESS_INSURANCE });
      await addRate({
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        endOn: new Date("2026-03-30"),
      });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("skips the payslips not given", async () => {
      const first = await payslipWithLines();
      const second = await payslipWithLines();
      await insure({
        employmentId: first.employmentId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
      });
      await insure({
        employmentId: second.employmentId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
      });
      await addRate({ contribution: OrganizationContribution.SICKNESS_INSURANCE });

      const contributions = await list({ payslipIds: [first.payslipId] });

      expect(contributions.map(({ payslip }) => payslip.id)).toEqual([first.payslipId]);
    });
  });

  describe("listOrganizationContributions with a statutory base", () => {
    const list = ({ payslipIds }: { payslipIds: [string, ...string[]] }) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
        return listOrganizationContributions({ tx, payslipIds });
      });

    const insuredPayslip = async () => {
      const { employmentId, positionId } = await hire();
      const payslipId = await createPayslip({
        db,
        organizationId,
        batchId: await createBatch({ db, organizationId, ...march }),
        employmentId,
        positionId,
        ...march,
      });
      await db.insert(employmentContributions).values({
        organizationId,
        employmentId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      });
      const [rate] = await db
        .insert(organizationContributionRates)
        .values({
          organizationId,
          contribution: OrganizationContribution.FAMILY_ALLOWANCE,
          startOn: new Date("2026-01-01"),
          payer: ContributionPayer.EMPLOYER,
          rate: 1.2,
        })
        .returning();
      return { payslipId, rateId: rate?.id ?? "" };
    };

    const addStatutoryBase = async ({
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

    test("returns the AHV/IV/EO base as base of the FAK", async () => {
      const { payslipId, rateId } = await insuredPayslip();
      await addStatutoryBase({
        payslipId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        base: 600_000n,
      });
      await addStatutoryBase({
        payslipId,
        contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        base: 500_000n,
      });

      expect(
        (await list({ payslipIds: [payslipId] })).map(({ rate: { id }, base }) => ({ id, base })),
      ).toEqual([{ id: rateId, base: 600_000n }]);
    });

    test("returns nothing without the AHV/IV/EO", async () => {
      const { payslipId } = await insuredPayslip();

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });

    test("returns nothing with only the ALV", async () => {
      const { payslipId } = await insuredPayslip();
      await addStatutoryBase({
        payslipId,
        contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        base: 600_000n,
      });

      expect(await list({ payslipIds: [payslipId] })).toEqual([]);
    });
  });
});
