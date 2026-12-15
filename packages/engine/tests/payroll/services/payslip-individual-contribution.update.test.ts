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
import { UpdatePayslipIndividualContributionService } from "../../../src/payroll/services/payslip-individual-contribution.update";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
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

describe("payroll/services/payslip-individual-contribution.update", () => {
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

  const service = ({
    payslipIndividualContributionId,
    userId = TEST_USER_ID,
  }: {
    payslipIndividualContributionId: string;
    userId?: string;
  }) =>
    UpdatePayslipIndividualContributionService.create({
      db,
      userId,
      payslipIndividualContributionId,
    });

  test("keeps the amount entered by hand", async () => {
    const { id, version } = await insertContribution();

    const result = await service({ payslipIndividualContributionId: id }).updateAmount({
      values: { version, amount: 16000n },
    });

    expect(result.status === "success" && result.result.amount).toBe(16000n);
  });

  test("switches the contribution to a manual amount", async () => {
    const { id, version } = await insertContribution();

    const result = await service({ payslipIndividualContributionId: id }).updateAmount({
      values: { version, amount: 16000n },
    });

    expect(result.status === "success" && result.result.amountMethod).toBe(
      ContributionAmountMethod.MANUAL,
    );
  });

  test("updates no other field than the amount", async () => {
    const { id, version } = await insertContribution();

    const values = { version, amount: 16000n, payer: PayslipContributionPayer.EMPLOYER };

    const result = await service({ payslipIndividualContributionId: id }).updateAmount({ values });

    expect(result.status === "success" && result.result.payer).toBe(
      PayslipContributionPayer.EMPLOYEE,
    );
  });

  test("bumps the version", async () => {
    const { id, version } = await insertContribution();

    const result = await service({ payslipIndividualContributionId: id }).updateAmount({
      values: { version, amount: 16000n },
    });

    expect(result.status === "success" && result.result.version).toBe(version + 1);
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
      const { id, version } = await insertContribution();
      await issue();

      const result = await service({ payslipIndividualContributionId: id }).updateAmount({
        values: { version, amount: 16000n },
      });

      expect(result.status).toBe("error");
    });

    test("returns an error for an outdated version", async () => {
      const { id, version } = await insertContribution();

      const result = await service({ payslipIndividualContributionId: id }).updateAmount({
        values: { version: version + 1, amount: 16000n },
      });

      expect(result.status).toBe("error");
    });

    test("returns an error to a user outside the organization", async () => {
      const { id, version } = await insertContribution();

      const result = await service({
        payslipIndividualContributionId: id,
        userId: TEST_OTHER_USER_ID,
      }).updateAmount({ values: { version, amount: 16000n } });

      expect(result.status).toBe("error");
    });
  });
});
