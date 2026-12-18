import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  ContributionAmountMethod,
  ContributionPayer,
  DbSchema,
  IndividualContribution,
  OrganizationContribution,
  PayslipContributionPayer,
  PayslipContributionType,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import { withDbContext } from "../../../../../src/_db";
import {
  listEmployeeBankRelations,
  listEmployeeContributions,
  listEmployments,
  listPayslipAggregates,
  listPayslipLines,
  listPayslips,
  listWageTypes,
} from "../../../../../src/jobs/workers/pdf-payslips/_helpers/payslips";
import {
  createBatch,
  createEmployee,
  createEmployeeBankRelation,
  createEmployment,
  createIndividualContributionAmount,
  createOrganization,
  createPayslip,
  resetDb,
  seedUser,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  wageTypeIdByCode,
} from "../../../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const statutoryContributions = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const organizationContributions = DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema;
const individualContributions = DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema;
const statutoryAdminCosts = DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema;
const statutoryContributionRates =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const organizationContributionRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const statutoryAdminCostRates =
  DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;

interface EmployeePayslip {
  employeeId: string;
  employmentId: string;
  payslipId: string;
}

describe("payslips helpers", () => {
  let organizationId: string;
  let batchId: string;
  let first: EmployeePayslip;
  let second: EmployeePayslip;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
    await seedUser({ db, userId: TEST_OTHER_USER_ID });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  const createEmployeeWithPayslip = async (): Promise<EmployeePayslip> => {
    const employeeId = await createEmployee({ db, organizationId });
    const employment = await createEmployment({ db, organizationId, employeeId });
    const payslipId = await createPayslip({ db, organizationId, batchId, ...employment });

    return { employeeId, employmentId: employment.employmentId, payslipId };
  };

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
    batchId = await createBatch({ db, organizationId });
    first = await createEmployeeWithPayslip();
    second = await createEmployeeWithPayslip();
  });

  const execWithUser = <T>({
    fn,
    userId = TEST_USER_ID,
  }: {
    fn: (tx: Tx) => Promise<T>;
    userId?: string;
  }): Promise<T> => withDbContext((dbContext) => dbContext.execWithUser({ userId, fn }));

  const createLine = async ({
    payslipId,
    code = "1000",
    unitPrice = 500_000n,
  }: {
    payslipId: string;
    code?: string;
    unitPrice?: bigint;
  }): Promise<string> => {
    const [row] = await db
      .insert(payslipLines)
      .values({
        organizationId,
        payslipId,
        wageTypeId: await wageTypeIdByCode({ db, organizationId, code }),
        quantity: 1,
        unitPrice,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  describe("listPayslips", () => {
    const list = ({
      payslipIds,
      listBatchId = batchId,
      userId,
    }: {
      payslipIds: string[];
      listBatchId?: string;
      userId?: string;
    }) =>
      execWithUser({
        fn: (tx) => listPayslips({ tx, batchId: listBatchId, payslipIds }),
        userId,
      });

    test("returns the payslips of the ids", async () => {
      const rows = await list({ payslipIds: [first.payslipId, second.payslipId] });

      expect(rows.map(({ id }) => id).toSorted()).toEqual(
        [first.payslipId, second.payslipId].toSorted(),
      );
    });

    test("ignores the other payslips of the batch", async () => {
      const rows = await list({ payslipIds: [first.payslipId] });

      expect(rows.map(({ id }) => id)).toEqual([first.payslipId]);
    });

    test("ignores a payslip of another batch", async () => {
      const listBatchId = await createBatch({
        db,
        organizationId,
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      expect(await list({ payslipIds: [first.payslipId], listBatchId })).toEqual([]);
    });

    test("returns nothing to a user outside the organization", async () => {
      expect(await list({ payslipIds: [first.payslipId], userId: TEST_OTHER_USER_ID })).toEqual([]);
    });
  });

  describe("listPayslipAggregates", () => {
    test("returns the totals of the payslips only", async () => {
      await createLine({ payslipId: first.payslipId });
      await createLine({ payslipId: first.payslipId, code: "6000", unitPrice: 10_000n });
      await createLine({ payslipId: second.payslipId, unitPrice: 700_000n });

      const rows = await execWithUser({
        fn: (tx) => listPayslipAggregates({ tx, payslipIds: [first.payslipId] }),
      });

      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        payslipId: first.payslipId,
        grossAmount: 500_000n,
        toPayAmount: 510_000n,
      });
    });
  });

  describe("listPayslipLines", () => {
    const list = (payslipIds: string[]) =>
      execWithUser({ fn: (tx) => listPayslipLines({ tx, payslipIds }) });

    test("returns the lines of the payslips in the order they were created", async () => {
      const ids = [
        await createLine({ payslipId: first.payslipId, code: "6000" }),
        await createLine({ payslipId: second.payslipId }),
        await createLine({ payslipId: first.payslipId }),
      ];

      const rows = await list([first.payslipId, second.payslipId]);

      expect(rows.map(({ id }) => id)).toEqual(ids);
    });

    test("ignores the lines of the other payslips", async () => {
      const id = await createLine({ payslipId: first.payslipId });
      await createLine({ payslipId: second.payslipId });

      expect((await list([first.payslipId])).map((row) => row.id)).toEqual([id]);
    });

    test("returns nothing for a payslip without lines", async () => {
      expect(await list([first.payslipId])).toEqual([]);
    });
  });

  describe("listEmployeeContributions", () => {
    const payers = [PayslipContributionPayer.EMPLOYEE, PayslipContributionPayer.EMPLOYER];

    const list = ({ payslipIds, userId }: { payslipIds: string[]; userId?: string }) =>
      execWithUser({ fn: (tx) => listEmployeeContributions({ tx, payslipIds }), userId });

    const createStatutoryContributions = async ({ payslipId }: { payslipId: string }) => {
      const [rate] = await db
        .select()
        .from(statutoryContributionRates)
        .where(eq(statutoryContributionRates.contribution, StatutoryContribution.SOCIAL_SECURITY));
      assertNonNullish(rate);

      await db.insert(statutoryContributions).values(
        payers.map((payer) => ({
          organizationId,
          payslipId,
          statutoryContributionRateId: rate.id,
          payer,
          base: 500_000n,
        })),
      );
    };

    const createOrganizationContributions = async ({ payslipId }: { payslipId: string }) => {
      const [rate] = await db
        .insert(organizationContributionRates)
        .values({
          organizationId,
          contribution: OrganizationContribution.SICKNESS_INSURANCE,
          startOn: new Date("2026-01-01"),
          payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
          rate: 0.5,
        })
        .returning();
      assertNonNullish(rate);

      await db.insert(organizationContributions).values(
        payers.map((payer) => ({
          organizationId,
          payslipId,
          organizationContributionRateId: rate.id,
          payer,
          base: 500_000n,
        })),
      );
    };

    const createIndividualContributions = async ({
      payslipId,
      employmentId,
    }: Pick<EmployeePayslip, "payslipId" | "employmentId">) => {
      const individualContributionAmountId = await createIndividualContributionAmount({
        db,
        organizationId,
        employmentId,
      });

      await db.insert(individualContributions).values(
        payers.map((payer) => ({
          organizationId,
          payslipId,
          individualContributionAmountId,
          payer,
          amountMethod: ContributionAmountMethod.MANUAL,
          amount: 25_000n,
        })),
      );
    };

    const createAdminCosts = async ({ payslipId }: { payslipId: string }) => {
      const [rate] = await db
        .insert(statutoryAdminCostRates)
        .values({
          organizationId,
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          startOn: new Date("2026-01-01"),
          payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
          rate: 2.55,
        })
        .returning();
      assertNonNullish(rate);

      await db.insert(statutoryAdminCosts).values(
        payers.map((payer) => ({
          organizationId,
          payslipId,
          statutoryAdminCostRateId: rate.id,
          payer,
          base: 53_000n,
        })),
      );
    };

    test("returns the share of the employee of every type of contribution", async () => {
      await createStatutoryContributions(first);
      await createOrganizationContributions(first);
      await createIndividualContributions(first);

      const rows = await list({ payslipIds: [first.payslipId] });

      expect(
        rows.map(({ type, contribution, payer, rate, base, amount }) => ({
          type,
          contribution,
          payer,
          rate,
          base,
          amount,
        })),
      ).toEqual([
        {
          type: PayslipContributionType.STATUTORY,
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          payer: PayslipContributionPayer.EMPLOYEE,
          rate: 5.3,
          base: 500_000n,
          amount: 26_500n,
        },
        {
          type: PayslipContributionType.ORGANIZATION,
          contribution: OrganizationContribution.SICKNESS_INSURANCE,
          payer: PayslipContributionPayer.EMPLOYEE,
          rate: 0.5,
          base: 500_000n,
          amount: 2_500n,
        },
        {
          type: PayslipContributionType.INDIVIDUAL,
          contribution: IndividualContribution.OCCUPATIONAL_PENSION,
          payer: PayslipContributionPayer.EMPLOYEE,
          rate: null,
          base: null,
          amount: 25_000n,
        },
      ]);
    });

    test("ignores the admin costs, even those paid by the employee", async () => {
      await createAdminCosts(first);

      expect(await list({ payslipIds: [first.payslipId] })).toEqual([]);
    });

    test("ignores the contributions of the other payslips", async () => {
      await createStatutoryContributions(second);

      expect(await list({ payslipIds: [first.payslipId] })).toEqual([]);
    });

    test("returns nothing to a user outside the organization", async () => {
      await createStatutoryContributions(first);

      expect(await list({ payslipIds: [first.payslipId], userId: TEST_OTHER_USER_ID })).toEqual([]);
    });
  });

  describe("listWageTypes", () => {
    const list = (wageTypeIds: string[]) =>
      execWithUser({ fn: (tx) => listWageTypes({ tx, wageTypeIds }) });

    test("returns only the wage types of the ids, once when repeated", async () => {
      const id = await wageTypeIdByCode({ db, organizationId, code: "1000" });

      expect((await list([id, id])).map(({ code }) => code)).toEqual(["1000"]);
    });

    test("returns nothing without ids", async () => {
      expect(await list([])).toEqual([]);
    });
  });

  describe("listEmployments", () => {
    test("returns only the employments of the ids", async () => {
      const rows = await execWithUser({
        fn: (tx) => listEmployments({ tx, employmentIds: [first.employmentId] }),
      });

      expect(rows.map(({ id, employeeId }) => ({ id, employeeId }))).toEqual([
        { id: first.employmentId, employeeId: first.employeeId },
      ]);
    });
  });

  describe("listEmployeeBankRelations", () => {
    const list = (bankRelationIds: string[]) =>
      execWithUser({ fn: (tx) => listEmployeeBankRelations({ tx, bankRelationIds }) });

    test("returns only the accounts of the ids", async () => {
      const id = await createEmployeeBankRelation({
        db,
        organizationId,
        employeeId: first.employeeId,
      });
      await createEmployeeBankRelation({ db, organizationId, employeeId: second.employeeId });

      expect((await list([id])).map((row) => row.id)).toEqual([id]);
    });

    test("returns a disabled account, since a past payslip keeps it", async () => {
      const id = await createEmployeeBankRelation({
        db,
        organizationId,
        employeeId: first.employeeId,
        disabledAt: new Date("2026-04-01"),
      });

      expect((await list([id])).map((row) => row.id)).toEqual([id]);
    });

    test("returns nothing without ids", async () => {
      expect(await list([])).toEqual([]);
    });
  });
});
