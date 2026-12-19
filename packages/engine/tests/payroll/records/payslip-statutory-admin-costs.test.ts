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
  ContributionPayer,
  DbSchema,
  LegalSex,
  PayslipContributionPayer,
  PayslipStatus,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import {
  DbCollectionPayslipStatutoryAdminCosts,
  DbPayslipStatutoryAdminCosts,
} from "../../../src/payroll/records/payslip-statutory-admin-costs";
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
const adminCosts = DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema;
const rates = DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const createPayslip = async (organizationId: string): Promise<string> => {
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
  return payslip.id;
};

describe("payroll/records/payslip-statutory-admin-costs", () => {
  let orgId: string;
  let payslipId: string;
  let rateId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);

    const [rate] = await db
      .insert(rates)
      .values({
        organizationId: orgId,
        contribution: StatutoryContribution.SOCIAL_SECURITY,
        payer: ContributionPayer.EMPLOYER,
        rate: 2.55,
        startOn: new Date("2026-01-01"),
      })
      .returning();
    assertNonNullish(rate);
    rateId = rate.id;
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    payslipId = await createPayslip(orgId);
  });

  const store = (userId = TEST_USER_ID) => DbPayslipStatutoryAdminCosts.create({ db, userId });

  const insertAdminCosts = async () => {
    const [row] = await db
      .insert(adminCosts)
      .values({
        organizationId: orgId,
        payslipId,
        statutoryAdminCostRateId: rateId,
        payer: PayslipContributionPayer.EMPLOYER,
        base: 100000n,
      })
      .returning();
    assertNonNullish(row);
    return row;
  };

  const issue = () =>
    db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, payslipId));

  describe("find", () => {
    test("returns the admin costs", async () => {
      const { id } = await insertAdminCosts();

      const result = await store().find({ pKey: id });

      expect(result.status === "success" && result.result?.base).toBe(100000n);
    });

    test("returns undefined to a user outside the organization", async () => {
      const { id } = await insertAdminCosts();

      const result = await store(TEST_OTHER_USER_ID).find({ pKey: id });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("list", () => {
    const list = ({
      userId = TEST_USER_ID,
      foreignKeyId = orgId,
    }: { userId?: string; foreignKeyId?: string } = {}) =>
      DbCollectionPayslipStatutoryAdminCosts.create({ db, userId, foreignKeyId }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

    test("returns the admin costs of the organization", async () => {
      const { id } = await insertAdminCosts();

      const result = await list();

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toContain(id);
    });

    test("returns none of the admin costs of another organization", async () => {
      await insertAdminCosts();

      const result = await list({ foreignKeyId: await createOrganization(db, TEST_USER_ID) });

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });

    test("returns nothing to a user outside the organization", async () => {
      await insertAdminCosts();

      const result = await list({ userId: TEST_OTHER_USER_ID });

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });
  });

  describe("insert", () => {
    test("is not supported", async () => {
      const result = await DbCollectionPayslipStatutoryAdminCosts.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: orgId,
      }).insert({
        values: {
          payslipId,
          statutoryAdminCostRateId: rateId,
          payer: PayslipContributionPayer.EMPLOYER,
          base: 100000n,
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
    test("changes the base and recomputes the amount", async () => {
      const { id, version } = await insertAdminCosts();

      const result = await store().update({ pKey: id, values: { version, base: 200000n } });

      expect(result.status === "success" && result.result.base).toBe(200000n);
      expect(result.status === "success" && result.result.amount).toBe(5100n);
    });

    test("bumps the version", async () => {
      const { id, version } = await insertAdminCosts();

      const result = await store().update({ pKey: id, values: { version, base: 200000n } });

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

      test("returns an error for the admin costs of an issued payslip", async () => {
        const { id, version } = await insertAdminCosts();
        await issue();

        const result = await store().update({ pKey: id, values: { version, base: 200000n } });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("delete", () => {
    test("deletes the admin costs", async () => {
      const { id } = await insertAdminCosts();

      const result = await store().delete({ pKey: id });

      expect(result.status === "success" && result.result?.id).toBe(id);
      expect(
        await db.select().from(adminCosts).where(eq(adminCosts.payslipId, payslipId)),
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

      test("returns an error for the admin costs of an issued payslip", async () => {
        const { id } = await insertAdminCosts();
        await issue();

        const result = await store().delete({ pKey: id });

        expect(result.status).toBe("error");
      });
    });
  });
});
