import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test,
} from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  ContributionAmountMethod,
  ContributionPayer,
  ContributionPeriodicity,
  DbSchema,
  IndividualContribution,
  LegalSex,
  PayslipContributionPayer,
  PayslipStatus,
} from "@usenullish/nullish-schema/db";
import {
  DbCollectionPayslipIndividualContributions,
  DbPayslipIndividualContributions,
} from "../../../src/payroll/records/payslip-individual-contributions";
import { EngineError } from "../../../src/errors";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const contributions = DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema;
const amounts = DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const createPayslip = async (
  organizationId: string,
): Promise<{ payslipId: string; employmentId: string }> => {
  const [batch] = await db
    .insert(batches)
    .values({ organizationId, ...march })
    .returning();
  assertNonNullish(batch);

  const [employee] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName: "Muster",
      firstName: "Anne",
      legalSex: LegalSex.FEMALE,
      bornOn: new Date("1990-01-01"),
      nationality: "CH",
      civilStatus: CivilStatus.SINGLE,
      postalCode: "3000",
      city: "Bern",
      country: "CH",
      language: "de",
    })
    .returning();
  assertNonNullish(employee);

  const employmentId = await insertEmployment({
    db,
    organizationId,
    employeeId: employee.id,
    startOn: new Date("2024-01-01"),
    workingScheduleId: await workingScheduleIdOf(db, organizationId),
  });

  const [position] = await db
    .select()
    .from(positions)
    .where(eq(positions.employmentId, employmentId));
  assertNonNullish(position);

  const [payslip] = await db
    .insert(payslips)
    .values({
      organizationId,
      batchId: batch.id,
      employmentId,
      positionId: position.id,
      ...march,
      currency: "CHF",
    })
    .returning();
  assertNonNullish(payslip);
  return { payslipId: payslip.id, employmentId };
};

describe("payroll/records/payslip-individual-contributions", () => {
  let orgId: string;
  let payslipId: string;
  let amountId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    const payslip = await createPayslip(orgId);
    payslipId = payslip.payslipId;

    const [amount] = await db
      .insert(amounts)
      .values({
        organizationId: orgId,
        employmentId: payslip.employmentId,
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYEE,
        amount: 32000n,
        periodicity: ContributionPeriodicity.MONTHLY,
        currency: "CHF",
      })
      .returning();
    assertNonNullish(amount);
    amountId = amount.id;
  });

  const store = (userId = TEST_USER_ID) => DbPayslipIndividualContributions.create({ db, userId });

  const insertContribution = async () => {
    const [row] = await db
      .insert(contributions)
      .values({
        organizationId: orgId,
        payslipId,
        individualContributionAmountId: amountId,
        payer: PayslipContributionPayer.EMPLOYEE,
        amountMethod: ContributionAmountMethod.CALCULATED,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const issue = () =>
    db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, payslipId));

  describe("find", () => {
    test("returns the contribution", async () => {
      const { id } = await insertContribution();

      const result = await store().find({ pKey: id });

      expect(result.status === "success" && result.result?.amount).toBe(32000n);
    });

    test("returns undefined to a user outside the organization", async () => {
      const { id } = await insertContribution();

      const result = await store(TEST_OTHER_USER_ID).find({ pKey: id });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("list", () => {
    const list = ({
      userId = TEST_USER_ID,
      foreignKeyId = orgId,
    }: { userId?: string; foreignKeyId?: string } = {}) =>
      DbCollectionPayslipIndividualContributions.create({ db, userId, foreignKeyId }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

    test("returns the contributions of the organization", async () => {
      const { id } = await insertContribution();

      const result = await list();

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toContain(id);
    });

    test("returns none of the contributions of another organization", async () => {
      await insertContribution();

      const result = await list({ foreignKeyId: await createOrganization(db, TEST_USER_ID) });

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });

    test("returns nothing to a user outside the organization", async () => {
      await insertContribution();

      const result = await list({ userId: TEST_OTHER_USER_ID });

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });
  });

  describe("insert", () => {
    test("is not supported", async () => {
      const result = await DbCollectionPayslipIndividualContributions.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: orgId,
      }).insert({
        values: {
          payslipId,
          individualContributionAmountId: amountId,
          payer: PayslipContributionPayer.EMPLOYEE,
          amountMethod: ContributionAmountMethod.CALCULATED,
        },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });
  });

  describe("update", () => {
    test("returns an EngineError and keeps the amount", async () => {
      const { id, version } = await insertContribution();

      const result = await store().update({ pKey: id, values: { version, amount: 16000n } });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);

      const [row] = await db.select().from(contributions).where(eq(contributions.id, id));
      expect(row?.amount).toBe(32000n);
    });
  });

  describe("delete", () => {
    test("deletes the contribution", async () => {
      const { id } = await insertContribution();

      const result = await store().delete({ pKey: id });

      expect(result.status === "success" && result.result?.id).toBe(id);
      expect(
        await db.select().from(contributions).where(eq(contributions.payslipId, payslipId)),
      ).toHaveLength(0);
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().delete({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for a contribution of an issued payslip", async () => {
        const { id } = await insertContribution();
        await issue();

        const result = await store().delete({ pKey: id });

        expect(result.status).toBe("error");
      });
    });
  });
});
